import { describe, expect, it } from "vitest";
import type { PlaywrightAuditResult } from "@/lib/scanner/playwright-scanner";
import { aiComplianceReportSchema } from "@/lib/types";
import {
  buildSanitizedAiPromptPayload,
  computeDeterministicComplianceReport,
} from "./analyzer";

function makeMockScanResult(overrides?: Partial<PlaywrightAuditResult>): PlaywrightAuditResult {
  return {
    requestedUrl: "https://shop.example.com",
    finalUrl: "https://shop.example.com/",
    domain: "shop.example.com",
    durationMs: 4200,
    darkPatternAnalysis: {
      bannerDetected: true,
      cmpVendor: "Custom Consent Banner",
      bannerTextSnippet: "We use cookies",
      hasAcceptAll: true,
      hasRejectAll: false,
      hasManagePreferences: true,
      acceptButtonStyle: {
        text: "Accept All",
        backgroundColor: "rgb(16, 185, 129)",
        color: "rgb(255, 255, 255)",
        areaPx: 6400,
      },
      rejectButtonStyle: null,
      visualAsymmetryRatio: null,
      preCheckedCount: 2,
      scrollBlocked: true,
      flags: [
        {
          code: "MISSING_REJECT_ALL",
          severity: "high",
          title: "Missing First-Layer 'Reject All' Button",
          description: "Missing reject",
          evidence: "Only Accept All visible",
        },
        {
          code: "PRE_CHECKED_TOGGLES",
          severity: "critical",
          title: "Pre-Checked Non-Essential Consent Toggles",
          description: "Pre-checked",
          evidence: "2 toggles pre-checked",
        },
      ],
    },
    rejectAttempted: false,
    rejectClickedLabel: null,
    rejectWorks: null,
    acceptClickedLabel: "Accept All",
    requests: [
      {
        phase: "pre_consent",
        url: "https://metrics.shop.example.com/collect?email=[REDACTED]&sr=1440x900",
        domain: "metrics.shop.example.com",
        etldPlusOne: "example.com",
        cnameTarget: "edge.dnsdelegation.io",
        cnameChainJson: ["edge.dnsdelegation.io"],
        isCnameCloaked: true,
        initiatorChainJson: ["shop.example.com", "metrics.shop.example.com"],
        initiatorDepth: 1,
        isFourthParty: false,
        piggybackedVia: null,
        resourceType: "fetch",
        method: "POST",
        statusCode: 200,
        category: "advertising",
        vendorName: "Criteo / Ad-Tech CNAME Proxy",
        matchedFilterList: "CNAME Cloaking Intel",
        isTracker: true,
        isDisguisedFirstParty: true,
        isPreConsentViolation: true,
        leakedSignalsJson: ["cname_cloaked_first_party_alias", "device_or_screen_metadata"],
        payloadShapeJson: {
          format: "json",
          topLevelKeys: ["event", "sku", "email"],
          queryKeys: ["sr"],
          detectedSignals: ["device_or_screen_metadata", "ecommerce_behavior"],
          redactedSample: { event: "view", sku: "SHOE-1", email: "[REDACTED]" },
          byteLength: 140,
        },
      },
      {
        phase: "pre_consent",
        url: "https://connect.facebook.net/en_US/fbevents.js",
        domain: "connect.facebook.net",
        etldPlusOne: "facebook.net",
        cnameTarget: null,
        cnameChainJson: [],
        isCnameCloaked: false,
        initiatorChainJson: ["shop.example.com", "widget.intercom.io", "connect.facebook.net"],
        initiatorDepth: 2,
        isFourthParty: true,
        piggybackedVia: "widget.intercom.io",
        resourceType: "script",
        method: "GET",
        statusCode: 200,
        category: "social_pixel",
        vendorName: "Meta Pixel",
        matchedFilterList: "EasyPrivacy",
        isTracker: true,
        isDisguisedFirstParty: false,
        isPreConsentViolation: true,
        leakedSignalsJson: ["cross_site_identifier"],
        payloadShapeJson: null,
      },
    ],
    cookiesPre: [
      {
        name: "_fbp",
        domain: "shop.example.com",
        path: "/",
        expires: 1800000000,
        httpOnly: false,
        secure: true,
        sameSite: "Lax",
        phase: "pre_consent",
        isTrackingCookie: true,
        redactedPreview: "fb.1…[len:24]",
        purposeHint: "Meta Pixel browser/click attribution ID",
      },
    ],
    cookiesPost: [],
    storagePre: [],
    storagePost: [],
    fingerprints: [
      {
        api: "canvas",
        method: "HTMLCanvasElement.toDataURL",
        phase: "pre_consent",
        callerScript: "https://shop.example.com/fp.js?token=supersecret1234567890",
        count: 2,
        detail: "220x40",
      },
    ],
    ...overrides,
  };
}

describe("AI Compliance Analyzer & Zod Validation", () => {
  it("never leaks raw tokens or query parameters into the sanitized AI prompt payload", () => {
    const scan = makeMockScanResult();
    const sanitized = buildSanitizedAiPromptPayload(scan);
    const json = JSON.stringify(sanitized);

    expect(json).not.toContain("supersecret1234567890");
    expect(json).not.toContain("fb.1");
    expect(sanitized.counts.preConsentViolations).toBe(2);
    expect(sanitized.counts.cnameCloaked).toBe(1);
    expect(sanitized.counts.fourthPartyPiggybacks).toBe(1);
    expect(sanitized.fingerprints[0].callerHost).toBe("shop.example.com");
  });

  it("produces high risk score, Grade D/F, and valid Zod output for leaky sites", () => {
    const scan = makeMockScanResult();
    const report = computeDeterministicComplianceReport(scan);

    const parsed = aiComplianceReportSchema.safeParse(report);
    expect(parsed.success).toBe(true);
    expect(report.riskScore).toBeGreaterThanOrEqual(60);
    expect(["D", "F"]).toContain(report.complianceGrade);
    expect(report.remediationPlan.length).toBeGreaterThanOrEqual(3);
    expect(report.endpointClassifications.length).toBe(2);
  });

  it("scores clean sites with zero violations as Grade A (0 risk)", () => {
    const clean = makeMockScanResult({
      darkPatternAnalysis: {
        bannerDetected: true,
        cmpVendor: "OneTrust",
        bannerTextSnippet: "Cookie Settings",
        hasAcceptAll: true,
        hasRejectAll: true,
        hasManagePreferences: true,
        acceptButtonStyle: {
          text: "Accept All",
          backgroundColor: "rgb(30, 41, 59)",
          color: "rgb(255, 255, 255)",
          areaPx: 4200,
        },
        rejectButtonStyle: {
          text: "Reject All",
          backgroundColor: "rgb(30, 41, 59)",
          color: "rgb(255, 255, 255)",
          areaPx: 4200,
        },
        visualAsymmetryRatio: 1,
        preCheckedCount: 0,
        scrollBlocked: false,
        flags: [],
      },
      requests: [],
      cookiesPre: [],
      fingerprints: [],
    });

    const report = computeDeterministicComplianceReport(clean);
    expect(aiComplianceReportSchema.safeParse(report).success).toBe(true);
    expect(report.riskScore).toBe(0);
    expect(report.complianceGrade).toBe("A");
  });
});
