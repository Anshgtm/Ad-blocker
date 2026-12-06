const TWO_PART_PUBLIC_SUFFIXES = new Set([
  "co.uk",
  "org.uk",
  "ac.uk",
  "gov.uk",
  "co.in",
  "net.in",
  "org.in",
  "com.au",
  "net.au",
  "org.au",
  "co.jp",
  "ne.jp",
  "or.jp",
  "com.br",
  "net.br",
  "co.nz",
  "co.za",
  "com.mx",
  "com.sg",
  "com.hk",
  "com.tw",
  "co.kr",
  "com.tr",
  "com.ar",
  "com.cn",
  "github.io",
  "vercel.app",
  "netlify.app",
  "herokuapp.com",
  "cloudfront.net",
  "azureedge.net",
  "amazonaws.com",
]);

/**
 * Extracts a normalized registrable domain (eTLD+1) without requiring a remote PSL download.
 */
export function getRegistrableDomain(rawHostname: string): string {
  const host = rawHostname
    .trim()
    .toLowerCase()
    .replace(/\.$/, "")
    .replace(/^\[|\]$/g, "");

  if (!host) return "";
  // IPv4 or IPv6 literal
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) {
    return host;
  }

  const labels = host.split(".").filter(Boolean);
  if (labels.length <= 2) return labels.join(".");

  const lastTwo = `${labels[labels.length - 2]}.${labels[labels.length - 1]}`;
  if (TWO_PART_PUBLIC_SUFFIXES.has(lastTwo) && labels.length >= 3) {
    return `${labels[labels.length - 3]}.${lastTwo}`;
  }

  return lastTwo;
}

export function isFirstPartyHost(requestHost: string, siteHost: string): boolean {
  const a = getRegistrableDomain(requestHost);
  const b = getRegistrableDomain(siteHost);
  if (!a || !b) return false;
  return a === b;
}

export function extractHostnameSafe(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return "";
  }
}
