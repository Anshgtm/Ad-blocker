import { generateText, Output } from "ai";
import { redactText } from "@/lib/privacy/redact";
import type { PlaywrightAuditResult } from "@/lib/scanner/playwright-scanner";
import {
  aiComplianceReportSchema,
  type AiComplianceReport,
  type AiEndpointClassification,
} from "@/lib/types";

export interface SanitizedAiPromptContext {
  targetDomain: string;
  scanProfile: "full" | "quick";
  rejectAttempted: boolean;
  rejectWorks: boolean | null;
  counts: {
    totalRequests: number;
    preConsentViolations: number;
    cnameCloaked: number;
    fourthPartyPiggybacks: number;
    disguisedFirstParty: number;
    fingerprintingApis: number;
    preConsentTrackingCookies: number;
    preConsentIdStorageKeys: number;
  };
  darkPatterns: {
    bannerDetected: boolean;
    cmpVendor: string | null;
    hasAcceptAll: boolean;
    hasRejectAll: boolean;
    visualAsymmetryRatio: number | null;
    preCheckedCount: number;
    scrollBlocked: boolean;
    flags: Array<{ code: string; severity: string; title: string; evidence: string }>;
  };
  preConsentEndpoints: Array<{
    domain: string;
    etldPlusOne: string;
    category: string;
    vendorName: string | null;
    isCnameCloaked: boolean;
    cnameTarget: string | null;
    isFourthParty: boolean;
    piggybackedVia: string | null;
    isDisguisedFirstParty: boolean;
    leakedSignals: string[];
    payloadKeys: string[];
    resourceType: string;
    method: string;
  }>;
  fingerprints: Array<{
    api: string;
    method: string;
    callerHost: string;
    count: number;
  }>;
  trackingCookiesPreConsent: Array<{
    name: string;
    domain: string;
    purposeHint: string;
  }>;
}

/**
 * Builds a strictly sanitized structural payload for LLM reasoning.
 * Zero raw cookie values, auth headers, emails, IPs, tokens, or full query strings are included.
 */
export function buildSanitizedAiPromptPayload(
  scan: PlaywrightAuditResult,
): SanitizedAiPromptContext {
  const preViolations = scan.requests.filter((r) => r.isPreConsentViolation);
  const preTrackingCookies = scan.cookiesPre.filter((c) => c.isTrackingCookie);
  const preIdStorage = scan.storagePre.filter((s) => s.looksLikeIdentifier);

  // Deduplicate endpoints by domain + category + phase=pre_consent for concise LLM context
  const seenEndpoints = new Map<
    string,
    SanitizedAiPromptContext["preConsentEndpoints"][number]
  >();

  for (const req of preViolations) {
    const key = `${req.domain}|${req.category}`;
    if (seenEndpoints.has(key)) continue;

    const payloadKeys = Array.from(
      new Set([
        ...(req.payloadShapeJson?.topLevelKeys ?? []),
        ...(req.payloadShapeJson?.queryKeys ?? []),
      ]),
    )
      .slice(0, 15)
      .map((k) => redactText(k));

    seenEndpoints.set(key, {
      domain: req.domain,
      etldPlusOne: req.etldPlusOne,
      category: req.category,
      vendorName: req.vendorName,
      isCnameCloaked: req.isCnameCloaked,
      cnameTarget: req.cnameTarget,
      isFourthParty: req.isFourthParty,
      piggybackedVia: req.piggybackedVia,
      isDisguisedFirstParty: req.isDisguisedFirstParty,
      leakedSignals: req.leakedSignalsJson.slice(0, 10),
      payloadKeys,
      resourceType: req.resourceType,
      method: req.method,
    });
  }

  return {
    targetDomain: scan.domain,
    scanProfile: scan.rejectAttempted ? "full" : "quick",
    rejectAttempted: scan.rejectAttempted,
    rejectWorks: scan.rejectWorks,
    counts: {
      totalRequests: scan.requests.length,
      preConsentViolations: preViolations.length,
      cnameCloaked: scan.requests.filter((r) => r.isCnameCloaked).length,
      fourthPartyPiggybacks: scan.requests.filter((r) => r.isFourthParty).length,
      disguisedFirstParty: scan.requests.filter((r) => r.isDisguisedFirstParty).length,
      fingerprintingApis: scan.fingerprints.filter((f) => f.phase === "pre_consent").length,
      preConsentTrackingCookies: preTrackingCookies.length,
      preConsentIdStorageKeys: preIdStorage.length,
    },
    darkPatterns: {
      bannerDetected: scan.darkPatternAnalysis.bannerDetected,
      cmpVendor: scan.darkPatternAnalysis.cmpVendor,
      hasAcceptAll: scan.darkPatternAnalysis.hasAcceptAll,
      hasRejectAll: scan.darkPatternAnalysis.hasRejectAll,
      visualAsymmetryRatio: scan.darkPatternAnalysis.visualAsymmetryRatio,
      preCheckedCount: scan.darkPatternAnalysis.preCheckedCount,
      scrollBlocked: scan.darkPatternAnalysis.scrollBlocked,
      flags: scan.darkPatternAnalysis.flags.map((f) => ({
        code: f.code,
        severity: f.severity,
        title: f.title,
        evidence: redactText(f.evidence),
      })),
    },
    preConsentEndpoints: Array.from(seenEndpoints.values()).slice(0, 20),
    fingerprints: scan.fingerprints
      .filter((f) => f.phase === "pre_consent")
      .slice(0, 12)
      .map((f) => {
        let callerHost = "inline-script";
        try {
          if (f.callerScript.startsWith("http")) {
            callerHost = new URL(f.callerScript).hostname;
          }
        } catch {
          callerHost = "inline-script";
        }
        return {
          api: f.api,
          method: f.method,
          callerHost,
          count: f.count,
        };
      }),
    trackingCookiesPreConsent: preTrackingCookies.slice(0, 15).map((c) => ({
      name: c.name,
      domain: c.domain,
      purposeHint: c.purposeHint,
    })),
  };
}

export function computeRiskScore(scan: PlaywrightAuditResult): number {
  let score = 0;

  const preViolations = scan.requests.filter((r) => r.isPreConsentViolation);
  const uniqueViolationDomains = new Set(preViolations.map((r) => r.domain)).size;
  score += Math.min(35, uniqueViolationDomains * 7);

  const cnameCount = new Set(
    scan.requests.filter((r) => r.isCnameCloaked).map((r) => r.domain),
  ).size;
  score += Math.min(20, cnameCount * 12);

  const fourthPartyCount = new Set(
    scan.requests.filter((r) => r.isFourthParty && r.isPreConsentViolation).map((r) => r.domain),
  ).size;
  score += Math.min(15, fourthPartyCount * 8);

  const disguisedCount = new Set(
    scan.requests.filter((r) => r.isDisguisedFirstParty).map((r) => r.domain + r.url.split("?")[0]),
  ).size;
  score += Math.min(15, disguisedCount * 8);

  const preFingerprints = scan.fingerprints.filter((f) => f.phase === "pre_consent");
  const distinctFpApis = new Set(preFingerprints.map((f) => f.api)).size;
  score += Math.min(18, distinctFpApis * 6);

  const preTrackingCookies = scan.cookiesPre.filter((c) => c.isTrackingCookie).length;
  score += Math.min(12, preTrackingCookies * 4);

  for (const flag of scan.darkPatternAnalysis.flags) {
    if (flag.severity === "critical") score += 12;
    else if (flag.severity === "high") score += 8;
    else if (flag.severity === "medium") score += 5;
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

function gradeFromRiskScore(score: number): "A" | "B" | "C" | "D" | "F" {
  if (score <= 15) return "A";
  if (score <= 34) return "B";
  if (score <= 59) return "C";
  if (score <= 79) return "D";
  return "F";
}

function humanizeSignals(signals: string[]): string {
  const map: Record<string, string> = {
    pii_or_hashed_contact: "contact identifiers / email hashes",
    device_or_screen_metadata: "screen resolution & device entropy",
    cross_site_identifier: "cross-site tracking IDs",
    ecommerce_behavior: "product / cart / pricing telemetry",
    browsing_url_referrer: "page URL & referrer headers",
    session_replay_telemetry: "DOM / mouse session replay events",
    cname_cloaked_first_party_alias: "CNAME-cloaked third-party broker routing",
    disguised_first_party_endpoint: "first-party proxy collector payload",
  };
  const labels = signals.map((s) => map[s] || s).slice(0, 4);
  return labels.length > 0 ? labels.join(", ") : "browser metadata & page URL";
}

/**
 * Deterministic policy engine used when no AI Gateway key is configured
 * or as a transparent fallback if the gateway request cannot complete.
 */
export function computeDeterministicComplianceReport(
  scan: PlaywrightAuditResult,
): AiComplianceReport {
  const riskScore = computeRiskScore(scan);
  const complianceGrade = gradeFromRiskScore(riskScore);
  const context = buildSanitizedAiPromptPayload(scan);

  const preCount = context.counts.preConsentViolations;
  const uniqueVendorCount = context.preConsentEndpoints.length;

  const leakedSignalsAll = Array.from(
    new Set(context.preConsentEndpoints.flatMap((e) => e.leakedSignals)),
  );
  const signalText = humanizeSignals(leakedSignalsAll);

  const headline =
    riskScore === 0
      ? `No pre-consent tracker leaks detected on ${scan.domain}`
      : preCount > 0
        ? `${uniqueVendorCount} tracking endpoint${uniqueVendorCount === 1 ? "" : "s"} fired before user consent on ${scan.domain}`
        : `Consent UX or fingerprinting compliance issues detected on ${scan.domain}`;

  const parts: string[] = [];
  if (preCount > 0) {
    parts.push(
      `Before clicking "Accept", ${uniqueVendorCount} third-party or disguised tracking endpoint${uniqueVendorCount === 1 ? "" : "s"} (${preCount} request${preCount === 1 ? "" : "s"}) transmitted ${signalText}.`,
    );
  } else {
    parts.push(
      `No unauthorized third-party network trackers fired before consent interaction on ${scan.domain}.`,
    );
  }
  if (context.counts.cnameCloaked > 0) {
    parts.push(
      `Detected ${context.counts.cnameCloaked} CNAME-cloaked request(s) routing a first-party subdomain to an external data processor, bypassing standard static ad-blockers.`,
    );
  }
  if (context.counts.fourthPartyPiggybacks > 0) {
    parts.push(
      `Observed fourth-party piggybacking where embedded third-party scripts loaded downstream marketing pixels without direct page tags.`,
    );
  }
  if (context.counts.fingerprintingApis > 0) {
    parts.push(
      `Detected ${context.counts.fingerprintingApis} browser fingerprinting probe(s) (Canvas/WebGL/Audio/Font) before consent.`,
    );
  }
  if (scan.rejectWorks === false) {
    parts.push(
      `Clicking "${scan.rejectClickedLabel || "Reject"}" failed to stop tracking activity.`,
    );
  }

  const keyViolations: string[] = [];
  if (preCount > 0) {
    keyViolations.push(
      `${preCount} pre-consent tracker request(s) across ${uniqueVendorCount} endpoint(s) prior to affirmative consent.`,
    );
  }
  if (context.counts.cnameCloaked > 0) {
    keyViolations.push(
      `CNAME cloaking detected on first-party subdomain(s) delegating to third-party trackers.`,
    );
  }
  if (context.counts.disguisedFirstParty > 0) {
    keyViolations.push(
      `Disguised first-party collection endpoint(s) transmitting tracking signals under your own domain.`,
    );
  }
  if (context.counts.fourthPartyPiggybacks > 0) {
    keyViolations.push(
      `Fourth-party script piggybacking discovered in JS initiator call stacks.`,
    );
  }
  if (context.counts.fingerprintingApis > 0) {
    keyViolations.push(
      `Pre-consent device fingerprinting via ${Array.from(new Set(context.fingerprints.map((f) => f.api))).join(", ")}.`,
    );
  }
  if (context.counts.preConsentTrackingCookies > 0) {
    keyViolations.push(
      `${context.counts.preConsentTrackingCookies} non-essential tracking cookie(s) written on initial page load.`,
    );
  }
  for (const f of scan.darkPatternAnalysis.flags) {
    keyViolations.push(`${f.title}: ${f.evidence}`);
  }

  const gdprAndCcpaRisks: AiComplianceReport["gdprAndCcpaRisks"] = [];
  if (preCount > 0 || context.counts.preConsentTrackingCookies > 0 || context.counts.fingerprintingApis > 0) {
    gdprAndCcpaRisks.push({
      regulation: "ePrivacy Directive / GDPR",
      articleOrSection: "Art. 5(3) ePrivacy & GDPR Art. 6(1)(a)",
      finding:
        "Non-essential tracking beacons, identifiers, or device fingerprinting executed prior to freely given, specific, informed opt-in consent.",
      severity: riskScore >= 60 ? "critical" : "high",
    });
  }
  if (scan.darkPatternAnalysis.flags.length > 0) {
    gdprAndCcpaRisks.push({
      regulation: "GDPR / EDPB Dark Patterns Guidelines",
      articleOrSection: "GDPR Art. 7(4) & Art. 5(1)(a)",
      finding: scan.darkPatternAnalysis.flags.map((f) => f.title).join("; "),
      severity: scan.darkPatternAnalysis.flags.some((f) => f.severity === "critical")
        ? "critical"
        : "high",
    });
  }
  if (context.counts.cnameCloaked > 0 || context.counts.fourthPartyPiggybacks > 0) {
    gdprAndCcpaRisks.push({
      regulation: "CCPA / CPRA",
      articleOrSection: "§ 1798.120 & § 1798.135 (Sharing / Sale Opt-Out)",
      finding:
        "Cloaked or piggybacked third-party data sharing may constitute undisclosed cross-context behavioral advertising without a functioning opt-out.",
      severity: "high",
    });
  }

  const remediationPlan: AiComplianceReport["remediationPlan"] = [];

  if (preCount > 0) {
    const sampleVendors = context.preConsentEndpoints
      .slice(0, 3)
      .map((e) => e.vendorName || e.domain)
      .join(", ");
    remediationPlan.push({
      title: "Gate Marketing & Analytics Scripts Behind Consent State",
      severity: "critical",
      offendingScriptOrTag: sampleVendors,
      whyItMatters:
        "Tags loaded unconditionally on initial HTML/hydration fire network requests and set identifiers before the user makes a consent choice.",
      fixSummary:
        "Enable Google Consent Mode v2 default-denied state before GTM loads, and mount analytics/pixel components only after explicit opt-in.",
      codeSnippet: `// Place BEFORE GTM / analytics scripts in <head> or root layout
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('consent', 'default', {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
  wait_for_update: 500
});`,
    });
  }

  if (context.counts.cnameCloaked > 0) {
    const cnameDomains = context.preConsentEndpoints
      .filter((e) => e.isCnameCloaked)
      .map((e) => `${e.domain} -> ${e.cnameTarget}`)
      .join(", ");
    remediationPlan.push({
      title: "Consent-Gate CNAME-Cloaked Subdomain Endpoints",
      severity: "high",
      offendingScriptOrTag: cnameDomains,
      whyItMatters:
        "Regulators treat CNAME-cloaked first-party subdomains delegating to third-party trackers identically to third-party scripts under GDPR Art. 5(3).",
      fixSummary:
        "Do not trigger calls to the CNAME-delegated endpoint until consent is granted, or strip persistent user/device IDs when operating in strictly anonymous cookieless mode.",
      codeSnippet: `// Example consent gate before calling first-party/CNAME analytics endpoint
export async function trackEvent(event: string, payload: Record<string, unknown>) {
  if (!consentStore.hasAnalyticsConsent()) return;
  await fetch('/api/collect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event, ...payload }),
  });
}`,
    });
  }

  if (scan.darkPatternAnalysis.flags.length > 0) {
    remediationPlan.push({
      title: "Provide Symmetrical 'Accept All' and 'Reject All' Consent Controls",
      severity: "high",
      offendingScriptOrTag: scan.darkPatternAnalysis.cmpVendor || "Consent Banner UI",
      whyItMatters:
        "Missing Reject All buttons, pre-checked toggles, scroll-locking walls, or oversized Accept buttons violate EDPB consent guidelines.",
      fixSummary:
        "Render a top-level 'Reject All' button with identical visual weight next to 'Accept All', default all non-essential toggles to off, and keep page scroll unlocked.",
      codeSnippet: `<div className="flex flex-wrap gap-3" role="dialog" aria-label="Cookie Preferences">
  <button type="button" onClick={handleRejectAll} className="px-4 py-2 text-sm font-medium rounded border">
    Reject All
  </button>
  <button type="button" onClick={handleAcceptAll} className="px-4 py-2 text-sm font-medium rounded border">
    Accept All
  </button>
</div>`,
    });
  }

  if (context.counts.fingerprintingApis > 0) {
    const fpCallers = Array.from(
      new Set(context.fingerprints.map((f) => f.callerHost)),
    ).join(", ");
    remediationPlan.push({
      title: "Remove Pre-Consent Canvas / WebGL / Audio Fingerprinting",
      severity: "critical",
      offendingScriptOrTag: fpCallers || "Inline fingerprinting script",
      whyItMatters:
        "Device fingerprinting accesses terminal equipment information without storage, triggering strict ePrivacy Art. 5(3) consent requirements.",
      fixSummary:
        "Defer SDKs invoking Canvas toDataURL, WebGL RENDERER readouts, or OfflineAudioContext until consent is accepted (or replace with server-side session tokens).",
      codeSnippet: `// Only initialize telemetry / fraud SDKs that inspect device entropy after consent
if (userConsent.analytics || userConsent.fraudOptIn) {
  await loadTelemetrySdk();
}`,
    });
  }

  const endpointClassifications: AiEndpointClassification[] =
    context.preConsentEndpoints.map((ep) => ({
      domain: ep.domain,
      category: ep.category as AiEndpointClassification["category"],
      vendorGuess: ep.vendorName,
      isLikelyTracker: true,
      confidence: ep.isCnameCloaked || ep.vendorName ? 0.94 : 0.78,
      plainEnglishPurpose: ep.isCnameCloaked
        ? `CNAME-cloaked subdomain forwarding requests to ${ep.cnameTarget || "an external tracking vendor"}.`
        : ep.isFourthParty
          ? `Fourth-party script piggybacked via ${ep.piggybackedVia || "an embedded third-party widget"}.`
          : ep.isDisguisedFirstParty
            ? "First-party endpoint exhibiting behavioral tracking payload patterns."
            : `${ep.vendorName || ep.domain} (${ep.category}) endpoint fired before consent.`,
      leakedDataSummary: `Sent ${humanizeSignals(ep.leakedSignals)}${ep.payloadKeys.length ? ` via keys [${ep.payloadKeys.slice(0, 6).join(", ")}]` : ""}.`,
    }));

  return {
    riskScore,
    complianceGrade,
    headline,
    plainEnglishLeakSummary: parts.join(" "),
    keyViolations: keyViolations.slice(0, 8),
    gdprAndCcpaRisks,
    remediationPlan: remediationPlan.slice(0, 8),
    endpointClassifications: endpointClassifications.slice(0, 20),
  };
}

export async function generateComplianceIntelligence(
  scan: PlaywrightAuditResult,
): Promise<{
  report: AiComplianceReport;
  aiMode: "gateway" | "heuristic";
  modelUsed: string | null;
  fallbackReason?: string;
}> {
  const deterministic = computeDeterministicComplianceReport(scan);
  const hasGatewayAuth = Boolean(
    process.env.AI_GATEWAY_API_KEY?.trim() ||
      process.env.VERCEL_OIDC_TOKEN?.trim(),
  );

  if (!hasGatewayAuth) {
    return {
      report: deterministic,
      aiMode: "heuristic",
      modelUsed: null,
    };
  }

  const reportModel = process.env.AI_REPORT_MODEL || "google/gemini-4-hydrogen";
  const fastFallbackModel = process.env.AI_FAST_MODEL || "google/gemini-2.5-flash";
  const sanitizedContext = buildSanitizedAiPromptPayload(scan);

  try {
    const { output } = await generateText({
      model: reportModel,
      providerOptions: {
        gateway: {
          models: [fastFallbackModel],
        },
      },
      output: Output.object({
        schema: aiComplianceReportSchema,
      }),
      instructions:
        "You are CloakAudit's Principal Privacy & Web Compliance AI Analyst. Analyze ONLY the redacted structural telemetry provided. Never fabricate endpoints or signals not present in the telemetry. Explain leaks in crisp plain English for engineering & legal leaders, score risk 0-100 (100 = highest violation risk), and provide copy-pasteable code/GTM remediation.",
      prompt: `Analyze this sanitized pre-consent & post-consent browser telemetry JSON and return the structured compliance report:\n\n${JSON.stringify(sanitizedContext, null, 2)}`,
    });

    const parsed = aiComplianceReportSchema.parse(output);
    return {
      report: parsed,
      aiMode: "gateway",
      modelUsed: reportModel,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "AI Gateway error";
    return {
      report: deterministic,
      aiMode: "heuristic",
      modelUsed: null,
      fallbackReason: message,
    };
  }
}
