import { describe, expect, it } from "vitest";
import { aiUnbreakRecommendationSchema, computeDeterministicUnbreakRule } from "./unbreaker";

describe("AI Surgical Unbreaker", () => {
  it("pinpoints payment SDK on checkout pages while keeping ad trackers blocked", () => {
    const rec = computeDeterministicUnbreakRule({
      siteUrl: "https://shop.example.com/checkout/payment",
      blockedDomains: [
        "doubleclick.net",
        "connect.facebook.net",
        "js.stripe.com",
        "analytics.tiktok.com",
      ],
      failedRequests: ["https://js.stripe.com/v3/"],
      consoleErrors: ["ReferenceError: Stripe is not defined from js.stripe.com"],
    });

    expect(aiUnbreakRecommendationSchema.safeParse(rec).success).toBe(true);
    expect(rec.recommendedDomain).toBe("js.stripe.com");
    expect(rec.pathPattern).toBe("/checkout*");
    expect(rec.keepBlockedDomains).toContain("doubleclick.net");
    expect(rec.keepBlockedDomains).toContain("connect.facebook.net");
    expect(rec.keepBlockedDomains).not.toContain("js.stripe.com");
  });

  it("pinpoints media CDN for video playback breakage without unblocking ads", () => {
    const rec = computeDeterministicUnbreakRule({
      siteUrl: "https://www.youtube.com/watch?v=demo",
      blockedDomains: ["doubleclick.net", "googlesyndication.com", "googlevideo.com"],
      failedRequests: ["https://rr1.googlevideo.com/videoplayback"],
    });

    expect(rec.recommendedDomain).toBe("googlevideo.com");
    expect(rec.pathPattern).toBe("/watch*");
    expect(rec.keepBlockedDomains).toContain("doubleclick.net");
  });
});
