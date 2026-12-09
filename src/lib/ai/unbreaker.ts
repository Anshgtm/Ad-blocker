import { generateText, Output } from "ai";
import { z } from "zod";
import { redactText } from "@/lib/privacy/redact";
import { matchStaticFilterList } from "@/lib/scanner/filter-lists";

export const aiUnbreakRecommendationSchema = z.object({
  recommendedDomain: z.string(),
  pathPattern: z.string(),
  reason: z.string(),
  confidence: z.number().min(0).max(1),
  keepBlockedDomains: z.array(z.string()),
});

export type AiUnbreakRecommendation = z.infer<
  typeof aiUnbreakRecommendationSchema
>;

export interface BrokenSiteDiagnosticInput {
  siteUrl: string;
  blockedDomains: string[];
  failedRequests?: string[];
  consoleErrors?: string[];
  pageFeatureHint?: string;
}

const FUNCTIONAL_DEPENDENCY_HINTS: Array<{
  pattern: RegExp;
  defaultPath: string;
  reason: string;
}> = [
  {
    pattern: /(stripe\.com|stripe\.network|paypal\.com|braintreegateway\.com|adyen\.com|checkout\.|razorpay\.com)/i,
    defaultPath: "/checkout/*",
    reason:
      "Required payment/checkout gateway SDK. Allowing it strictly on checkout paths restores payments while keeping marketing trackers blocked site-wide.",
  },
  {
    pattern: /(auth0\.com|clerk\.|accounts\.google\.com|login\.microsoftonline\.com|okta\.com|turnstile|challenges\.cloudflare\.com|recaptcha\.net|hcaptcha\.com)/i,
    defaultPath: "/login*",
    reason:
      "Required authentication, OAuth, or bot-verification dependency needed for login/signup flows.",
  },
  {
    pattern: /(googlevideo\.com|ytimg\.com|vimeocdn\.com|player\.vimeo\.com|mux\.com|jwplatform\.com|cloudfront\.net|fastly\.net)/i,
    defaultPath: "/*",
    reason:
      "Core video/media delivery CDN required for playback without re-enabling ad-serving endpoints.",
  },
  {
    pattern: /(maps\.googleapis\.com|api\.mapbox\.com|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com)/i,
    defaultPath: "/*",
    reason:
      "Functional UI/library asset host required by interactive components on this path.",
  },
];

function inferPathPattern(parsedUrl: URL, defaultPath: string): string {
  const path = parsedUrl.pathname || "/";
  if (path === "/" || path.length <= 1) return defaultPath;
  const firstSegment = path.split("/").filter(Boolean)[0];
  if (!firstSegment) return defaultPath;
  if (/checkout|cart|pay|billing/i.test(firstSegment)) return `/${firstSegment}*`;
  if (/login|signin|signup|auth|account/i.test(firstSegment)) return `/${firstSegment}*`;
  if (/watch|video|player/i.test(firstSegment)) return `/${firstSegment}*`;
  return `/${firstSegment}*`;
}

export function computeDeterministicUnbreakRule(
  input: BrokenSiteDiagnosticInput,
): AiUnbreakRecommendation {
  let parsedSite: URL;
  try {
    parsedSite = new URL(input.siteUrl);
  } catch {
    parsedSite = new URL("https://example.com/");
  }

  const uniqueBlocked = Array.from(
    new Set(input.blockedDomains.map((d) => d.trim().toLowerCase()).filter(Boolean)),
  );
  const failedHaystack = (input.failedRequests ?? []).join(" ").toLowerCase();
  const errorHaystack = (input.consoleErrors ?? []).join(" ").toLowerCase();

  let bestDomain = uniqueBlocked[0] || "";
  let bestScore = -999;
  let bestPath = inferPathPattern(parsedSite, "/*");
  let bestReason =
    "Allowing only this specific dependency restores page functionality while keeping all other ad/tracker networks blocked.";

  for (const domain of uniqueBlocked) {
    let score = 0;
    let candidatePath = inferPathPattern(parsedSite, "/*");
    let candidateReason = bestReason;

    const staticMatch = matchStaticFilterList(domain);
    // Heavily penalize pure ad & social pixels so we never unblock ad networks
    if (
      staticMatch &&
      (staticMatch.category === "advertising" ||
        staticMatch.category === "social_pixel" ||
        staticMatch.category === "session_replay")
    ) {
      score -= 80;
    }

    for (const hint of FUNCTIONAL_DEPENDENCY_HINTS) {
      if (hint.pattern.test(domain)) {
        score += 100;
        candidatePath = inferPathPattern(parsedSite, hint.defaultPath);
        candidateReason = hint.reason;
        break;
      }
    }

    if (failedHaystack.includes(domain)) score += 35;
    if (errorHaystack.includes(domain)) score += 30;
    if (/cdn|sdk|api|auth|pay|video|media|static/i.test(domain)) score += 20;

    if (score > bestScore) {
      bestScore = score;
      bestDomain = domain;
      bestPath = candidatePath;
      bestReason = candidateReason;
    }
  }

  if (!bestDomain) {
    bestDomain = parsedSite.hostname;
  }

  return {
    recommendedDomain: bestDomain,
    pathPattern: bestPath,
    reason: bestReason,
    confidence: bestScore >= 100 ? 0.94 : bestScore >= 20 ? 0.78 : 0.62,
    keepBlockedDomains: uniqueBlocked.filter((d) => d !== bestDomain),
  };
}

export async function diagnoseBrokenSiteAndGenerateUnbreakRule(
  input: BrokenSiteDiagnosticInput,
): Promise<{
  recommendation: AiUnbreakRecommendation;
  aiMode: "gateway" | "heuristic";
}> {
  const deterministic = computeDeterministicUnbreakRule(input);
  const hasGatewayAuth = Boolean(
    process.env.AI_GATEWAY_API_KEY?.trim() ||
      process.env.VERCEL_OIDC_TOKEN?.trim(),
  );

  if (!hasGatewayAuth || input.blockedDomains.length === 0) {
    return { recommendation: deterministic, aiMode: "heuristic" };
  }

  let safeUrl = input.siteUrl;
  try {
    const parsed = new URL(input.siteUrl);
    safeUrl = `${parsed.origin}${parsed.pathname}`;
  } catch {
    safeUrl = redactText(input.siteUrl);
  }

  const sanitizedContext = {
    siteUrl: safeUrl,
    pageFeatureHint: redactText(input.pageFeatureHint || ""),
    blockedDomains: Array.from(new Set(input.blockedDomains)).slice(0, 40),
    failedRequests: (input.failedRequests || []).slice(0, 15).map((r) => redactText(r)),
    consoleErrors: (input.consoleErrors || []).slice(0, 15).map((e) => redactText(e)),
  };

  try {
    const fastModel = process.env.AI_FAST_MODEL || "google/gemini-2.5-flash";
    const { output } = await generateText({
      model: fastModel,
      output: Output.object({ schema: aiUnbreakRecommendationSchema }),
      instructions:
        "You are CloakAudit's Surgical Site Unbreaker AI. Given a broken web page and blocked domains, identify the SINGLE functional domain (e.g. payment, auth, captcha, media CDN) causing breakage and generate a minimal pathPattern (such as /checkout/* or /watch*). NEVER unblock advertising/social pixels when a functional SDK explains the error.",
      prompt: `Diagnose the broken page and return a single surgical allow rule:\n${JSON.stringify(sanitizedContext, null, 2)}`,
    });

    const parsed = aiUnbreakRecommendationSchema.parse(output);
    return { recommendation: parsed, aiMode: "gateway" };
  } catch {
    return { recommendation: deterministic, aiMode: "heuristic" };
  }
}
