import { describe, expect, it } from "vitest";
import type { DetectedRequestRecord, ScanRunRecord } from "@/db/schema";
import { computeScanDiff } from "./diff";

function fakeScan(id: string, riskScore: number, preConsentCount: number): ScanRunRecord {
  return {
    id,
    workspaceId: null,
    siteId: null,
    shareToken: id,
    url: "https://example.com",
    finalUrl: "https://example.com/",
    domain: "example.com",
    status: "completed",
    scanProfile: "full",
    errorMessage: null,
    riskScore,
    preConsentCount,
    postRejectCount: 0,
    postAcceptCount: 0,
    rejectWorks: true,
    cnameCloakedCount: 0,
    fourthPartyCount: 0,
    disguisedFirstPartyCount: 0,
    fingerprintingCount: 0,
    darkPatternFlagsJson: null,
    leakedDataSummaryJson: [],
    cookiesPreJson: [],
    cookiesPostJson: [],
    storagePreJson: [],
    storagePostJson: [],
    fingerprintsJson: [],
    aiSummaryJson: null,
    aiMode: "heuristic",
    durationMs: 1000,
    createdAt: new Date(),
    completedAt: new Date(),
  };
}

function fakeReq(domain: string): DetectedRequestRecord {
  return {
    id: domain,
    scanId: "s",
    phase: "pre_consent",
    url: `https://${domain}/p.js`,
    domain,
    etldPlusOne: domain,
    cnameTarget: null,
    cnameChainJson: [],
    isCnameCloaked: false,
    initiatorChainJson: [],
    initiatorDepth: 1,
    isFourthParty: false,
    piggybackedVia: null,
    resourceType: "script",
    method: "GET",
    statusCode: 200,
    category: "advertising",
    vendorName: domain,
    matchedFilterList: "EasyPrivacy",
    isTracker: true,
    isDisguisedFirstParty: false,
    isPreConsentViolation: true,
    leakedSignalsJson: [],
    payloadShapeJson: null,
    aiClassificationJson: null,
    createdAt: new Date(),
  };
}

describe("Scan-to-Scan Diff Engine", () => {
  it("identifies newly introduced and removed tracker domains across deployments", () => {
    const prev = fakeScan("prev", 20, 1);
    const latest = fakeScan("latest", 55, 3);

    const diff = computeScanDiff(
      latest,
      [fakeReq("google-analytics.com"), fakeReq("connect.facebook.net"), fakeReq("analytics.tiktok.com")],
      prev,
      [fakeReq("google-analytics.com"), fakeReq("hotjar.com")],
    );

    expect(diff.riskScoreDelta).toBe(35);
    expect(diff.preConsentDelta).toBe(2);
    expect(diff.addedTrackerDomains).toEqual([
      "connect.facebook.net",
      "analytics.tiktok.com",
    ]);
    expect(diff.removedTrackerDomains).toEqual(["hotjar.com"]);
    expect(diff.regressionDetected).toBe(true);
  });
});
