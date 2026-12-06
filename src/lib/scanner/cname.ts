import dns from "node:dns/promises";
import { getRegistrableDomain } from "./domain-utils";

export interface KnownCnameVendor {
  suffix: string;
  vendor: string;
  category: "analytics" | "advertising" | "session_replay" | "first_party_disguised";
}

export const KNOWN_CNAME_TRACKER_TARGETS: KnownCnameVendor[] = [
  { suffix: "omtrdc.net", vendor: "Adobe Analytics (CNAME Cloaked)", category: "analytics" },
  { suffix: "2o7.net", vendor: "Adobe Omniture (CNAME Cloaked)", category: "analytics" },
  { suffix: "adobedc.net", vendor: "Adobe Experience Edge", category: "analytics" },
  { suffix: "eulerian.net", vendor: "Eulerian Analytics", category: "analytics" },
  { suffix: "dnsdelegation.io", vendor: "Criteo / Ad-Tech CNAME Proxy", category: "advertising" },
  { suffix: "criteo.com", vendor: "Criteo (CNAME Cloaked)", category: "advertising" },
  { suffix: "at-o.net", vendor: "AT Internet / Piano Analytics", category: "analytics" },
  { suffix: "piano.io", vendor: "Piano Analytics", category: "analytics" },
  { suffix: "pardot.com", vendor: "Salesforce Pardot", category: "advertising" },
  { suffix: "mktoresp.com", vendor: "Marketo Tracking", category: "advertising" },
  { suffix: "bkrtx.com", vendor: "Oracle BlueKai", category: "advertising" },
  { suffix: "segment.io", vendor: "Segment CDP", category: "analytics" },
  { suffix: "segment.com", vendor: "Segment CDP", category: "analytics" },
  { suffix: "lytics.io", vendor: "Lytics CDP", category: "analytics" },
  { suffix: "wizaly.com", vendor: "Wizaly Attribution", category: "advertising" },
  { suffix: "keywee.co", vendor: "Keywee Tracking", category: "advertising" },
  { suffix: "commandersact.com", vendor: "Commanders Act", category: "analytics" },
  { suffix: "storetail.io", vendor: "Storetail Ad Tracking", category: "advertising" },
  { suffix: "ingenious.cloud", vendor: "Ingenious Attribution", category: "advertising" },
  { suffix: "fathomdns.com", vendor: "Fathom Analytics Custom Domain", category: "analytics" },
  { suffix: "plausible.io", vendor: "Plausible Analytics Proxy", category: "analytics" },
  { suffix: "posthog.com", vendor: "PostHog Reverse Proxy", category: "analytics" },
  { suffix: "hs-analytics.net", vendor: "HubSpot Analytics", category: "analytics" },
  { suffix: "klaviyo.com", vendor: "Klaviyo Tracking", category: "advertising" },
];

export type CnameResolverFn = (hostname: string) => Promise<string[]>;

const defaultCnameResolver: CnameResolverFn = async (hostname: string) => {
  const timeoutPromise = new Promise<string[]>((_, reject) =>
    setTimeout(() => reject(new Error("CNAME lookup timeout")), 2000),
  );
  return Promise.race([dns.resolveCname(hostname), timeoutPromise]);
};

export interface CnameResolutionResult {
  hostname: string;
  chain: string[];
  finalTarget: string | null;
  isCnameCloaked: boolean;
  knownCnameVendor: KnownCnameVendor | null;
}

export function matchKnownCnameTarget(targetHostname: string): KnownCnameVendor | null {
  const lower = targetHostname.toLowerCase().replace(/\.$/, "");
  for (const entry of KNOWN_CNAME_TRACKER_TARGETS) {
    if (lower === entry.suffix || lower.endsWith(`.${entry.suffix}`)) {
      return entry;
    }
  }
  return null;
}

/**
 * Resolves a subdomain's DNS CNAME chain (depth <= 5, cycle-safe) and flags
 * first-party subdomains that CNAME-delegate to a different registrable domain.
 */
export async function resolveCnameCloaking(
  requestHostname: string,
  siteHostname: string,
  resolver: CnameResolverFn = defaultCnameResolver,
  maxDepth = 5,
): Promise<CnameResolutionResult> {
  const cleanHost = requestHostname.trim().toLowerCase().replace(/\.$/, "");
  const siteEtld = getRegistrableDomain(siteHostname);
  const reqEtld = getRegistrableDomain(cleanHost);

  // Only first-party subdomains (not apex or already third-party) can CNAME cloak
  if (!cleanHost || reqEtld !== siteEtld || cleanHost === siteEtld) {
    return {
      hostname: cleanHost,
      chain: [],
      finalTarget: null,
      isCnameCloaked: false,
      knownCnameVendor: null,
    };
  }

  const visited = new Set<string>([cleanHost]);
  const chain: string[] = [];
  let cursor = cleanHost;

  for (let depth = 0; depth < maxDepth; depth++) {
    try {
      const targets = await resolver(cursor);
      if (!targets || targets.length === 0) break;
      const next = targets[0].trim().toLowerCase().replace(/\.$/, "");
      if (!next || visited.has(next)) break;
      visited.add(next);
      chain.push(next);
      cursor = next;
    } catch {
      break;
    }
  }

  if (chain.length === 0) {
    return {
      hostname: cleanHost,
      chain: [],
      finalTarget: null,
      isCnameCloaked: false,
      knownCnameVendor: null,
    };
  }

  const finalTarget = chain[chain.length - 1];
  const targetEtld = getRegistrableDomain(finalTarget);
  const knownVendor = chain.map(matchKnownCnameTarget).find(Boolean) ?? null;

  // Ignore pure generic CDN aliases unless they match a known tracker target or tracking subdomain pattern
  const isGenericStaticCdn =
    /^(cdn|static|assets|img|images|media)\./i.test(cleanHost) &&
    !knownVendor &&
    /(cloudflare|fastly|cloudfront|akamaiedge|edgesuite|edgekey|vercel-dns|netlify)/i.test(
      finalTarget,
    );

  const isCnameCloaked =
    targetEtld !== siteEtld && (!isGenericStaticCdn || Boolean(knownVendor));

  return {
    hostname: cleanHost,
    chain,
    finalTarget,
    isCnameCloaked,
    knownCnameVendor: knownVendor,
  };
}
