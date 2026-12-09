import type { DetectedRequestRecord, ScanRunRecord } from "@/db/schema";

export interface ScanDiffSummary {
  latestScanId: string;
  previousScanId: string;
  riskScoreDelta: number;
  preConsentDelta: number;
  addedTrackerDomains: string[];
  removedTrackerDomains: string[];
  newFingerprintingApis: string[];
  regressionDetected: boolean;
}

export function computeScanDiff(
  latestScan: ScanRunRecord,
  latestRequests: DetectedRequestRecord[],
  previousScan: ScanRunRecord,
  previousRequests: DetectedRequestRecord[],
): ScanDiffSummary {
  const latestDomains = new Set(
    latestRequests
      .filter((r) => r.isTracker || r.isCnameCloaked || r.isDisguisedFirstParty)
      .map((r) => r.domain),
  );
  const previousDomains = new Set(
    previousRequests
      .filter((r) => r.isTracker || r.isCnameCloaked || r.isDisguisedFirstParty)
      .map((r) => r.domain),
  );

  const addedTrackerDomains = Array.from(latestDomains).filter(
    (d) => !previousDomains.has(d),
  );
  const removedTrackerDomains = Array.from(previousDomains).filter(
    (d) => !latestDomains.has(d),
  );

  const prevFp = new Set(previousScan.fingerprintsJson.map((f) => f.api));
  const newFingerprintingApis = Array.from(
    new Set(latestScan.fingerprintsJson.map((f) => f.api)),
  ).filter((api) => !prevFp.has(api));

  const riskScoreDelta = latestScan.riskScore - previousScan.riskScore;
  const preConsentDelta =
    latestScan.preConsentCount - previousScan.preConsentCount;

  const regressionDetected =
    addedTrackerDomains.length > 0 ||
    newFingerprintingApis.length > 0 ||
    riskScoreDelta > 0;

  return {
    latestScanId: latestScan.id,
    previousScanId: previousScan.id,
    riskScoreDelta,
    preConsentDelta,
    addedTrackerDomains,
    removedTrackerDomains,
    newFingerprintingApis,
    regressionDetected,
  };
}
