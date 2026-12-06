import type { RedactedPayloadShape, TrackerCategory } from "@/lib/types";
import { getRegistrableDomain, isFirstPartyHost } from "./domain-utils";
import type { CnameResolutionResult } from "./cname";

export interface KnownTrackerSignature {
  domainSuffix: string;
  vendor: string;
  category: TrackerCategory;
  listSource: string;
}

export const TRACKER_DOMAIN_SIGNATURES: KnownTrackerSignature[] = [
  // Advertising & Ad Tech
  { domainSuffix: "doubleclick.net", vendor: "Google DoubleClick", category: "advertising", listSource: "EasyPrivacy" },
  { domainSuffix: "googlesyndication.com", vendor: "Google AdSense / Ads", category: "advertising", listSource: "EasyList" },
  { domainSuffix: "googleadservices.com", vendor: "Google Ads Conversion", category: "advertising", listSource: "EasyList" },
  { domainSuffix: "adservice.google.com", vendor: "Google Ad Services", category: "advertising", listSource: "EasyList" },
  { domainSuffix: "criteo.com", vendor: "Criteo", category: "advertising", listSource: "EasyPrivacy" },
  { domainSuffix: "criteo.net", vendor: "Criteo", category: "advertising", listSource: "EasyPrivacy" },
  { domainSuffix: "taboola.com", vendor: "Taboola", category: "advertising", listSource: "EasyList" },
  { domainSuffix: "outbrain.com", vendor: "Outbrain", category: "advertising", listSource: "EasyList" },
  { domainSuffix: "adnxs.com", vendor: "AppNexus / Xandr", category: "advertising", listSource: "EasyPrivacy" },
  { domainSuffix: "rubiconproject.com", vendor: "Magnite / Rubicon", category: "advertising", listSource: "EasyList" },
  { domainSuffix: "pubmatic.com", vendor: "PubMatic", category: "advertising", listSource: "EasyList" },
  { domainSuffix: "openx.net", vendor: "OpenX", category: "advertising", listSource: "EasyList" },
  { domainSuffix: "casalemedia.com", vendor: "Index Exchange", category: "advertising", listSource: "EasyList" },
  { domainSuffix: "adsrvr.org", vendor: "The Trade Desk", category: "advertising", listSource: "EasyPrivacy" },
  { domainSuffix: "rlcdn.com", vendor: "LiveRamp Identity", category: "advertising", listSource: "EasyPrivacy" },
  { domainSuffix: "demdex.net", vendor: "Adobe Audience Manager", category: "advertising", listSource: "EasyPrivacy" },
  { domainSuffix: "krxd.net", vendor: "Salesforce Krux", category: "advertising", listSource: "EasyPrivacy" },
  { domainSuffix: "bat.bing.com", vendor: "Microsoft Advertising (Bing UET)", category: "advertising", listSource: "EasyPrivacy" },
  { domainSuffix: "amazon-adsystem.com", vendor: "Amazon Advertising", category: "advertising", listSource: "EasyList" },
  { domainSuffix: "klaviyo.com", vendor: "Klaviyo Marketing", category: "advertising", listSource: "EasyPrivacy" },

  // Social Pixels
  { domainSuffix: "connect.facebook.net", vendor: "Meta Pixel", category: "social_pixel", listSource: "EasyPrivacy" },
  { domainSuffix: "facebook.com", vendor: "Meta Tracking / Graph", category: "social_pixel", listSource: "EasyPrivacy" },
  { domainSuffix: "analytics.tiktok.com", vendor: "TikTok Pixel", category: "social_pixel", listSource: "EasyPrivacy" },
  { domainSuffix: "tiktok.com", vendor: "TikTok Pixel", category: "social_pixel", listSource: "EasyPrivacy" },
  { domainSuffix: "snap.licdn.com", vendor: "LinkedIn Insight Tag", category: "social_pixel", listSource: "EasyPrivacy" },
  { domainSuffix: "px.ads.linkedin.com", vendor: "LinkedIn Ads Pixel", category: "social_pixel", listSource: "EasyPrivacy" },
  { domainSuffix: "analytics.twitter.com", vendor: "X / Twitter Pixel", category: "social_pixel", listSource: "EasyPrivacy" },
  { domainSuffix: "ads-twitter.com", vendor: "X / Twitter Ads", category: "social_pixel", listSource: "EasyPrivacy" },
  { domainSuffix: "sc-static.net", vendor: "Snapchat Pixel", category: "social_pixel", listSource: "EasyPrivacy" },
  { domainSuffix: "ct.pinterest.com", vendor: "Pinterest Tag", category: "social_pixel", listSource: "EasyPrivacy" },
  { domainSuffix: "redditstatic.com", vendor: "Reddit Pixel", category: "social_pixel", listSource: "EasyPrivacy" },

  // Analytics & Tag Managers
  { domainSuffix: "google-analytics.com", vendor: "Google Analytics", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "googletagmanager.com", vendor: "Google Tag Manager", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "analytics.google.com", vendor: "Google Analytics 4", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "segment.io", vendor: "Segment CDP", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "segment.com", vendor: "Segment CDP", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "mixpanel.com", vendor: "Mixpanel", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "amplitude.com", vendor: "Amplitude", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "posthog.com", vendor: "PostHog Analytics", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "heap-api.com", vendor: "Heap Analytics", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "heapanalytics.com", vendor: "Heap Analytics", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "hs-analytics.net", vendor: "HubSpot Analytics", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "hs-scripts.com", vendor: "HubSpot Scripts", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "hubspot.com", vendor: "HubSpot", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "intercom.io", vendor: "Intercom Widget", category: "analytics", listSource: "Disconnect" },
  { domainSuffix: "intercomcdn.com", vendor: "Intercom CDN", category: "analytics", listSource: "Disconnect" },
  { domainSuffix: "omtrdc.net", vendor: "Adobe Analytics", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "scorecardresearch.com", vendor: "Comscore", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "quantserve.com", vendor: "Quantcast", category: "analytics", listSource: "EasyPrivacy" },
  { domainSuffix: "newrelic.com", vendor: "New Relic Browser", category: "analytics", listSource: "Disconnect" },
  { domainSuffix: "nr-data.net", vendor: "New Relic Telemetry", category: "analytics", listSource: "Disconnect" },
  { domainSuffix: "datadoghq-browser-agent.com", vendor: "Datadog RUM", category: "analytics", listSource: "Disconnect" },

  // Session Replay & Fingerprinting
  { domainSuffix: "hotjar.com", vendor: "Hotjar Session Replay", category: "session_replay", listSource: "EasyPrivacy" },
  { domainSuffix: "hotjar.io", vendor: "Hotjar Session Replay", category: "session_replay", listSource: "EasyPrivacy" },
  { domainSuffix: "fullstory.com", vendor: "FullStory Session Replay", category: "session_replay", listSource: "EasyPrivacy" },
  { domainSuffix: "clarity.ms", vendor: "Microsoft Clarity", category: "session_replay", listSource: "EasyPrivacy" },
  { domainSuffix: "logrocket.com", vendor: "LogRocket Session Replay", category: "session_replay", listSource: "EasyPrivacy" },
  { domainSuffix: "mouseflow.com", vendor: "Mouseflow", category: "session_replay", listSource: "EasyPrivacy" },
  { domainSuffix: "luckyorange.com", vendor: "Lucky Orange", category: "session_replay", listSource: "EasyPrivacy" },
  { domainSuffix: "fpjs.io", vendor: "FingerprintJS", category: "fingerprinting", listSource: "EasyPrivacy" },
  { domainSuffix: "fpnpmcdn.net", vendor: "FingerprintJS Pro", category: "fingerprinting", listSource: "EasyPrivacy" },
  { domainSuffix: "fingerprint.com", vendor: "Fingerprint Pro", category: "fingerprinting", listSource: "EasyPrivacy" },

  // Consent Management Platforms (CMP) — needed to load banner, NOT violation by itself
  { domainSuffix: "cookielaw.org", vendor: "OneTrust CMP", category: "consent_cmp", listSource: "CMP Registry" },
  { domainSuffix: "onetrust.com", vendor: "OneTrust CMP", category: "consent_cmp", listSource: "CMP Registry" },
  { domainSuffix: "cookiebot.com", vendor: "Cookiebot CMP", category: "consent_cmp", listSource: "CMP Registry" },
  { domainSuffix: "usercentrics.eu", vendor: "Usercentrics CMP", category: "consent_cmp", listSource: "CMP Registry" },
  { domainSuffix: "didomi.io", vendor: "Didomi CMP", category: "consent_cmp", listSource: "CMP Registry" },
  { domainSuffix: "cookieyes.com", vendor: "CookieYes CMP", category: "consent_cmp", listSource: "CMP Registry" },
  { domainSuffix: "trustarc.com", vendor: "TrustArc CMP", category: "consent_cmp", listSource: "CMP Registry" },
];

const DISGUISED_ENDPOINT_PATH_RE =
  /\/(?:api\/)?(?:collect|_t|_telemetry|telemetry|beacon|pixel|events?|track(?:ing)?|metrics?|analytics|g\/collect|v1\/(?:t|p|track|identify|page)|tr|log-?event|demo-collect)(?:\/|\?|$)/i;

const ESSENTIAL_ASSET_TYPES = new Set([
  "stylesheet",
  "font",
  "image",
]);

export function matchStaticFilterList(hostname: string): KnownTrackerSignature | null {
  const lower = hostname.toLowerCase();
  for (const sig of TRACKER_DOMAIN_SIGNATURES) {
    if (lower === sig.domainSuffix || lower.endsWith(`.${sig.domainSuffix}`)) {
      return sig;
    }
  }
  return null;
}

export interface RequestClassificationInput {
  url: string;
  domain: string;
  siteDomain: string;
  phase: "pre_consent" | "post_reject" | "post_accept";
  resourceType: string;
  method: string;
  cnameResult: CnameResolutionResult;
  initiatorChain: string[];
  payloadShape: RedactedPayloadShape | null;
}

export interface RequestClassificationOutput {
  etldPlusOne: string;
  category: TrackerCategory;
  vendorName: string | null;
  matchedFilterList: string | null;
  isTracker: boolean;
  isDisguisedFirstParty: boolean;
  isFourthParty: boolean;
  piggybackedVia: string | null;
  isPreConsentViolation: boolean;
  leakedSignals: string[];
}

export function classifyNetworkRequest(
  input: RequestClassificationInput,
): RequestClassificationOutput {
  const etldPlusOne = getRegistrableDomain(input.domain);
  const firstParty = isFirstPartyHost(input.domain, input.siteDomain);
  const staticMatch = matchStaticFilterList(input.domain);
  const pathname = (() => {
    try {
      return new URL(input.url).pathname;
    } catch {
      return "";
    }
  })();

  const leakedSignals = new Set<string>(input.payloadShape?.detectedSignals ?? []);

  // Analyze initiator chain for fourth-party piggybacking
  // Chain contains script hostnames in execution order: [site/first-script, intermediate-3p, ..., current]
  const thirdPartyInitiators = input.initiatorChain.filter((host) => {
    if (!host) return false;
    return !isFirstPartyHost(host, input.siteDomain) && host !== input.domain;
  });

  const piggybackedVia =
    thirdPartyInitiators.length > 0 ? thirdPartyInitiators[0] : null;
  const isFourthParty =
    Boolean(piggybackedVia) &&
    (!firstParty || input.cnameResult.isCnameCloaked);

  let category: TrackerCategory = "unknown";
  let vendorName: string | null = null;
  let matchedFilterList: string | null = null;
  let isTracker = false;
  let isDisguisedFirstParty = false;

  if (staticMatch) {
    category = staticMatch.category;
    vendorName = staticMatch.vendor;
    matchedFilterList = staticMatch.listSource;
    isTracker = staticMatch.category !== "consent_cmp";
  } else if (input.cnameResult.isCnameCloaked) {
    isTracker = true;
    isDisguisedFirstParty = true;
    if (input.cnameResult.knownCnameVendor) {
      category = input.cnameResult.knownCnameVendor.category;
      vendorName = input.cnameResult.knownCnameVendor.vendor;
      matchedFilterList = "CNAME Cloaking Intel";
    } else {
      category = "first_party_disguised";
      vendorName = `CNAME Proxy → ${getRegistrableDomain(input.cnameResult.finalTarget || "")}`;
      matchedFilterList = "CNAME Delegation Heuristic";
    }
    leakedSignals.add("cname_cloaked_first_party_alias");
  } else if (firstParty) {
    // Check disguised first-party analytics / proxy endpoints that evade EasyList
    const hasTrackingPath = DISGUISED_ENDPOINT_PATH_RE.test(pathname);
    const hasTrackingPayload =
      leakedSignals.has("device_or_screen_metadata") ||
      leakedSignals.has("cross_site_identifier") ||
      leakedSignals.has("session_replay_telemetry") ||
      (leakedSignals.has("ecommerce_behavior") && input.method !== "GET");

    const isBeaconOrTelemetryCall =
      input.resourceType === "ping" ||
      input.resourceType === "beacon" ||
      ((input.resourceType === "xhr" || input.resourceType === "fetch") &&
        (hasTrackingPath || hasTrackingPayload)) ||
      (input.resourceType === "image" && hasTrackingPath);

    if (hasTrackingPath || (isBeaconOrTelemetryCall && hasTrackingPayload)) {
      category = leakedSignals.has("session_replay_telemetry")
        ? "session_replay"
        : "first_party_disguised";
      vendorName = "Disguised 1st-Party Telemetry Endpoint";
      matchedFilterList = "CloakAudit Payload Heuristic";
      isTracker = true;
      isDisguisedFirstParty = true;
      leakedSignals.add("disguised_first_party_endpoint");
    } else if (ESSENTIAL_ASSET_TYPES.has(input.resourceType)) {
      category = "essential_cdn";
    }
  } else {
    // Unknown third-party domain: inspect payload & resource type heuristics
    if (
      leakedSignals.has("cross_site_identifier") ||
      leakedSignals.has("device_or_screen_metadata") ||
      leakedSignals.has("session_replay_telemetry") ||
      DISGUISED_ENDPOINT_PATH_RE.test(pathname) ||
      input.resourceType === "ping" ||
      input.resourceType === "beacon"
    ) {
      category = leakedSignals.has("session_replay_telemetry")
        ? "session_replay"
        : "analytics";
      vendorName = `Unlisted 3rd-Party (${etldPlusOne})`;
      matchedFilterList = "CloakAudit Behavioral Heuristic";
      isTracker = true;
    } else if (ESSENTIAL_ASSET_TYPES.has(input.resourceType)) {
      category = "essential_cdn";
    }
  }

  const isPreConsentViolation =
    input.phase === "pre_consent" &&
    isTracker &&
    category !== "consent_cmp" &&
    category !== "essential_cdn";

  return {
    etldPlusOne,
    category,
    vendorName,
    matchedFilterList,
    isTracker,
    isDisguisedFirstParty,
    isFourthParty,
    piggybackedVia,
    isPreConsentViolation,
    leakedSignals: Array.from(leakedSignals),
  };
}
