import { TRACKER_DOMAIN_SIGNATURES } from "@/lib/scanner/filter-lists";
import { KNOWN_CNAME_TRACKER_TARGETS } from "@/lib/scanner/cname";

export interface ExtensionDnrTemplate {
  id: number;
  domain: string;
  vendor: string;
  category: "ad_popup" | "advertising" | "analytics" | "session_replay" | "fingerprinting" | "social_pixel" | "cname_target";
  plainEnglishSummary: string;
}

const AD_AND_POPUP_DOMAINS: Array<{
  domain: string;
  vendor: string;
  category: "ad_popup" | "advertising";
  plainEnglishSummary: string;
}> = [
  { domain: "popads.net", vendor: "PopAds", category: "ad_popup", plainEnglishSummary: "Popup/popunder ad network" },
  { domain: "popcash.net", vendor: "PopCash", category: "ad_popup", plainEnglishSummary: "Popup ad redirect network" },
  { domain: "propellerads.com", vendor: "PropellerAds", category: "ad_popup", plainEnglishSummary: "Intrusive popunder & push ad broker" },
  { domain: "propu.sh", vendor: "PropellerAds Push", category: "ad_popup", plainEnglishSummary: "Push notification & popup ad script" },
  { domain: "adsterra.com", vendor: "Adsterra", category: "ad_popup", plainEnglishSummary: "Popup & banner ad network" },
  { domain: "highperformanceformat.com", vendor: "Adsterra Scripts", category: "ad_popup", plainEnglishSummary: "Popup & banner ad script host" },
  { domain: "hilltopads.net", vendor: "HilltopAds", category: "ad_popup", plainEnglishSummary: "Popup & interstitial ad network" },
  { domain: "exoclick.com", vendor: "ExoClick", category: "ad_popup", plainEnglishSummary: "Popunder & native ad network" },
  { domain: "trafficjunky.net", vendor: "TrafficJunky", category: "ad_popup", plainEnglishSummary: "Ad popup & banner network" },
  { domain: "juicyads.com", vendor: "JuicyAds", category: "ad_popup", plainEnglishSummary: "Popup & display ad broker" },
  { domain: "mgid.com", vendor: "MGID", category: "advertising", plainEnglishSummary: "Native recommendation ad widgets" },
  { domain: "revcontent.com", vendor: "Revcontent", category: "advertising", plainEnglishSummary: "Native ad widget network" },
  { domain: "adroll.com", vendor: "AdRoll", category: "advertising", plainEnglishSummary: "Cross-site retargeting pixel" },
  { domain: "sharethrough.com", vendor: "Sharethrough", category: "advertising", plainEnglishSummary: "Programmatic ad exchange" },
  { domain: "mediavine.com", vendor: "Mediavine", category: "advertising", plainEnglishSummary: "Heavy display ad & video ad loader" },
  { domain: "adthrive.com", vendor: "Raptive / AdThrive", category: "advertising", plainEnglishSummary: "Display ad script & header bidding" },
  { domain: "cafemedia.com", vendor: "CafeMedia", category: "advertising", plainEnglishSummary: "Header bidding ad wrapper" },
  { domain: "prebid.org", vendor: "Prebid", category: "advertising", plainEnglishSummary: "Header bidding ad auction script" },
  { domain: "3lift.com", vendor: "TripleLift", category: "advertising", plainEnglishSummary: "Programmatic native ad exchange" },
  { domain: "smartadserver.com", vendor: "Equativ / SmartAdServer", category: "advertising", plainEnglishSummary: "Display & video ad server" },
  { domain: "teads.tv", vendor: "Teads", category: "advertising", plainEnglishSummary: "Outstream video ad player" },
  { domain: "yieldmo.com", vendor: "Yieldmo", category: "advertising", plainEnglishSummary: "Mobile & banner ad marketplace" },
  { domain: "sovrn.com", vendor: "Sovrn", category: "advertising", plainEnglishSummary: "Ad exchange & header bidding" },
  { domain: "quantcount.com", vendor: "Quantcast Ads", category: "advertising", plainEnglishSummary: "Audience measurement & ad targeting" },
  { domain: "2mdn.net", vendor: "Google Campaign Manager", category: "advertising", plainEnglishSummary: "Rich media & video ad creatives" },
];

export function getExtensionBlockTemplates(): ExtensionDnrTemplate[] {
  const seen = new Set<string>();
  const list: ExtensionDnrTemplate[] = [];
  let nextId = 1001;

  for (const ad of AD_AND_POPUP_DOMAINS) {
    if (seen.has(ad.domain)) continue;
    seen.add(ad.domain);
    list.push({
      id: nextId++,
      domain: ad.domain,
      vendor: ad.vendor,
      category: ad.category,
      plainEnglishSummary: ad.plainEnglishSummary,
    });
  }

  for (const sig of TRACKER_DOMAIN_SIGNATURES) {
    if (sig.category === "consent_cmp") continue;
    if (seen.has(sig.domainSuffix)) continue;
    seen.add(sig.domainSuffix);
    list.push({
      id: nextId++,
      domain: sig.domainSuffix,
      vendor: sig.vendor,
      category:
        sig.category === "first_party_disguised" || sig.category === "essential_cdn" || sig.category === "unknown"
          ? "analytics"
          : sig.category,
      plainEnglishSummary: `${sig.vendor} (${sig.category.replace("_", " ")})`,
    });
  }

  for (const cname of KNOWN_CNAME_TRACKER_TARGETS) {
    if (seen.has(cname.suffix)) continue;
    seen.add(cname.suffix);
    list.push({
      id: nextId++,
      domain: cname.suffix,
      vendor: cname.vendor,
      category: "cname_target",
      plainEnglishSummary: `CNAME-cloaked broker target (${cname.vendor})`,
    });
  }

  return list;
}

export const COSMETIC_AD_SELECTORS = [
  "ins.adsbygoogle",
  "[id^='google_ads_iframe']",
  "[id^='div-gpt-ad']",
  ".ytd-ad-slot-renderer",
  "ytd-ad-slot-renderer",
  "ytd-banner-promo-renderer",
  ".ytp-ad-overlay-container",
  ".ytp-ad-message-container",
  "[data-ad-slot]",
  "[class*='sponsored-ad']",
  "[id*='taboola-']",
  "[class*='OUTBRAIN']",
  ".trc_rbox_outer",
  "[class*='popunder-overlay']",
];
