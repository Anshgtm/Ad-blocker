import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata.goog",
  "instance-data",
]);

const BLOCKED_HOSTNAME_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".home.arpa",
  ".lan",
  ".corp",
];

function ipv4ToUint32(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    result = (result << 8) | num;
  }
  return result >>> 0;
}

function isIpv4InCidr(ipNum: number, baseIp: string, prefixLen: number): boolean {
  const baseNum = ipv4ToUint32(baseIp);
  if (baseNum === null) return false;
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipNum & mask) === (baseNum & mask);
}

/**
 * Checks whether an IPv4 or IPv6 literal belongs to a loopback, private,
 * link-local, cloud metadata, CGNAT, multicast, or reserved address block.
 */
export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().split("%")[0];
  const version = net.isIP(ip);

  if (version === 4) {
    const num = ipv4ToUint32(ip);
    if (num === null) return true;
    const blockedRanges: ReadonlyArray<readonly [string, number]> = [
      ["0.0.0.0", 8], // "This" network
      ["10.0.0.0", 8], // RFC1918
      ["100.64.0.0", 10], // CGNAT RFC6598
      ["127.0.0.0", 8], // Loopback
      ["169.254.0.0", 16], // Link-local & AWS/GCP/Azure metadata
      ["172.16.0.0", 12], // RFC1918
      ["192.0.0.0", 24], // IETF protocol assignments
      ["192.0.2.0", 24], // TEST-NET-1
      ["192.88.99.0", 24], // 6to4 relay anycast
      ["192.168.0.0", 16], // RFC1918
      ["198.18.0.0", 15], // Benchmarking
      ["198.51.100.0", 24], // TEST-NET-2
      ["203.0.113.0", 24], // TEST-NET-3
      ["224.0.0.0", 4], // Multicast
      ["240.0.0.0", 4], // Reserved / Broadcast
    ];
    return blockedRanges.some(([base, prefix]) => isIpv4InCidr(num, base, prefix));
  }

  if (version === 6) {
    // Unspecified (::) and loopback (::1)
    if (ip === "::" || ip === "::1" || ip === "0:0:0:0:0:0:0:1" || ip === "0:0:0:0:0:0:0:0") {
      return true;
    }
    // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
    if (ip.startsWith("::ffff:")) {
      const tail = ip.slice(7);
      if (net.isIPv4(tail)) {
        return isPrivateOrReservedIp(tail);
      }
      const hexParts = tail.split(":");
      if (hexParts.length === 2) {
        const hi = parseInt(hexParts[0], 16);
        const lo = parseInt(hexParts[1], 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
          const v4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
          return isPrivateOrReservedIp(v4);
        }
      }
      return true;
    }
    // Unique local (fc00::/7), link-local (fe80::/10), multicast (ff00::/8), NAT64 (64:ff9b::/96)
    if (
      ip.startsWith("fc") ||
      ip.startsWith("fd") ||
      ip.startsWith("fe8") ||
      ip.startsWith("fe9") ||
      ip.startsWith("fea") ||
      ip.startsWith("feb") ||
      ip.startsWith("ff") ||
      ip.startsWith("64:ff9b:") ||
      ip.startsWith("2001:db8:")
    ) {
      return true;
    }
    return false;
  }

  return true;
}

export function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!lower) return true;
  if (BLOCKED_HOSTNAMES.has(lower)) return true;
  if (BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => lower.endsWith(suffix))) {
    return true;
  }
  // Reject integer / octal / hex obfuscated IP hostnames like 2130706433 or 0x7f000001
  if (/^(0x[0-9a-f]+|\d+)$/i.test(lower)) {
    return true;
  }
  if (net.isIP(lower)) {
    return isPrivateOrReservedIp(lower);
  }
  return false;
}

export interface ValidatedTarget {
  normalizedUrl: URL;
  hostname: string;
  resolvedIps: string[];
  isBuiltInDemo: boolean;
}

/**
 * Validates and normalizes a user-supplied audit target URL against SSRF vectors.
 * Only permits the explicit built-in Compliance Lab path if `builtInDemoOrigin` is matched exactly.
 */
export async function validateTargetUrl(
  rawUrl: string,
  options?: { builtInDemoOrigin?: string },
): Promise<ValidatedTarget> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error("Please enter a valid URL to audit.");
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(trimmed);
  const withScheme = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error("Invalid URL format. Example: https://example.com");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are permitted.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("URLs containing embedded credentials are not allowed.");
  }

  // Exact match allowance ONLY for CloakAudit's built-in /demo-site compliance testbed
  if (options?.builtInDemoOrigin) {
    const demoOriginUrl = new URL(options.builtInDemoOrigin);
    if (
      parsed.origin === demoOriginUrl.origin &&
      parsed.pathname === "/demo-site"
    ) {
      return {
        normalizedUrl: parsed,
        hostname: parsed.hostname.toLowerCase(),
        resolvedIps: ["127.0.0.1"],
        isBuiltInDemo: true,
      };
    }
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");

  if (isBlockedHostname(hostname)) {
    throw new Error(
      `Blocked target "${hostname}": private, loopback, and internal network hosts are prohibited (SSRF protection).`,
    );
  }

  // If the hostname is a direct public IP literal, verify and return
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error(`Blocked private or reserved IP address: ${hostname}`);
    }
    return {
      normalizedUrl: parsed,
      hostname,
      resolvedIps: [hostname],
      isBuiltInDemo: false,
    };
  }

  // Resolve DNS A/AAAA records and verify all returned IPs are public
  let records: { address: string; family: number }[];
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new Error(`Unable to resolve DNS for "${hostname}".`);
  }

  if (!records.length) {
    throw new Error(`No DNS records found for "${hostname}".`);
  }

  const resolvedIps: string[] = [];
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error(
        `Blocked target "${hostname}": resolves to private or reserved IP (${record.address}).`,
      );
    }
    resolvedIps.push(record.address);
  }

  return {
    normalizedUrl: parsed,
    hostname,
    resolvedIps,
    isBuiltInDemo: false,
  };
}

/**
 * Synchronous guard run inside Playwright page.route() on every outbound browser sub-request
 * to block redirects or embedded fetches to local/private/metadata targets or non-HTTP schemes.
 */
export function isRequestUrlSafeForBrowser(
  requestUrl: string,
  builtInDemoOrigin?: string,
): boolean {
  if (requestUrl.startsWith("data:") || requestUrl.startsWith("blob:")) {
    return true;
  }

  let parsed: URL;
  try {
    parsed = new URL(requestUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return false;
  }

  if (builtInDemoOrigin) {
    try {
      const demo = new URL(builtInDemoOrigin);
      if (parsed.origin === demo.origin) {
        return true;
      }
    } catch {
      // ignore invalid origin
    }
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return !isBlockedHostname(host);
}
