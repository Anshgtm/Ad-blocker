import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";
import {
  detectedRequests,
  scanRuns,
  type DetectedRequestRecord,
  type ScanRunRecord,
} from "@/db/schema";
import { generateComplianceIntelligence } from "@/lib/ai/analyzer";
import { runPrivacyAuditScan } from "@/lib/scanner/playwright-scanner";
import type { ScanProfile } from "@/lib/types";

export interface FullScanPayload {
  scan: ScanRunRecord;
  requests: DetectedRequestRecord[];
}

export function createShareToken(): string {
  return crypto.randomBytes(9).toString("base64url");
}

export async function createAndExecuteScan(params: {
  url: string;
  scanProfile?: ScanProfile;
  builtInDemoOrigin?: string;
}): Promise<{ scanId: string; shareToken: string; aiMode: "gateway" | "heuristic" }> {
  if (!isDatabaseConfigured()) {
    throw new Error("DATABASE_URL is not configured.");
  }

  const db = getDb();
  const shareToken = createShareToken();
  const scanProfile = params.scanProfile ?? "full";

  let initialDomain = "pending";
  try {
    const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/i.test(params.url.trim())
      ? params.url.trim()
      : `https://${params.url.trim()}`;
    initialDomain = new URL(withScheme).hostname.toLowerCase();
  } catch {
    initialDomain = params.url.slice(0, 64);
  }

  const [created] = await db
    .insert(scanRuns)
    .values({
      shareToken,
      url: params.url.trim(),
      domain: initialDomain,
      status: "running",
      scanProfile,
    })
    .returning();

  try {
    const result = await runPrivacyAuditScan({
      url: params.url,
      scanProfile,
      builtInDemoOrigin: params.builtInDemoOrigin,
    });

    const aiOut = await generateComplianceIntelligence(result);

    const preViolations = result.requests.filter((r) => r.isPreConsentViolation);
    const postRejectTrackers = result.requests.filter(
      (r) => r.phase === "post_reject" && r.isTracker && r.category !== "consent_cmp",
    );
    const postAcceptTrackers = result.requests.filter(
      (r) => r.phase === "post_accept" && r.isTracker && r.category !== "consent_cmp",
    );

    const classificationByDomain = new Map(
      aiOut.report.endpointClassifications.map((c) => [c.domain, c]),
    );

    await db
      .update(scanRuns)
      .set({
        url: result.requestedUrl,
        finalUrl: result.finalUrl,
        domain: result.domain,
        status: "completed",
        riskScore: aiOut.report.riskScore,
        preConsentCount: preViolations.length,
        postRejectCount: postRejectTrackers.length,
        postAcceptCount: postAcceptTrackers.length,
        rejectWorks: result.rejectWorks,
        cnameCloakedCount: result.requests.filter((r) => r.isCnameCloaked).length,
        fourthPartyCount: result.requests.filter((r) => r.isFourthParty).length,
        disguisedFirstPartyCount: result.requests.filter(
          (r) => r.isDisguisedFirstParty,
        ).length,
        fingerprintingCount: result.fingerprints.filter(
          (f) => f.phase === "pre_consent",
        ).length,
        darkPatternFlagsJson: result.darkPatternAnalysis,
        leakedDataSummaryJson: aiOut.report.keyViolations,
        cookiesPreJson: result.cookiesPre,
        cookiesPostJson: result.cookiesPost,
        storagePreJson: result.storagePre,
        storagePostJson: result.storagePost,
        fingerprintsJson: result.fingerprints,
        aiSummaryJson: aiOut.report,
        aiMode: aiOut.aiMode,
        durationMs: result.durationMs,
        completedAt: new Date(),
      })
      .where(eq(scanRuns.id, created.id));

    if (result.requests.length > 0) {
      await db.insert(detectedRequests).values(
        result.requests.map((r) => ({
          scanId: created.id,
          phase: r.phase,
          url: r.url,
          domain: r.domain,
          etldPlusOne: r.etldPlusOne,
          cnameTarget: r.cnameTarget,
          cnameChainJson: r.cnameChainJson,
          isCnameCloaked: r.isCnameCloaked,
          initiatorChainJson: r.initiatorChainJson,
          initiatorDepth: r.initiatorDepth,
          isFourthParty: r.isFourthParty,
          piggybackedVia: r.piggybackedVia,
          resourceType: r.resourceType,
          method: r.method,
          statusCode: r.statusCode,
          category: r.category,
          vendorName: r.vendorName,
          matchedFilterList: r.matchedFilterList,
          isTracker: r.isTracker,
          isDisguisedFirstParty: r.isDisguisedFirstParty,
          isPreConsentViolation: r.isPreConsentViolation,
          leakedSignalsJson: r.leakedSignalsJson,
          payloadShapeJson: r.payloadShapeJson,
          aiClassificationJson: classificationByDomain.get(r.domain) ?? null,
        })),
      );
    }

    return {
      scanId: created.id,
      shareToken: created.shareToken,
      aiMode: aiOut.aiMode,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Scan execution failed";
    await db
      .update(scanRuns)
      .set({
        status: "failed",
        errorMessage: message,
        completedAt: new Date(),
      })
      .where(eq(scanRuns.id, created.id));
    throw err;
  }
}

export async function getScanWithRequestsById(
  id: string,
): Promise<FullScanPayload | null> {
  if (!isDatabaseConfigured()) return null;
  const db = getDb();
  const [scan] = await db
    .select()
    .from(scanRuns)
    .where(eq(scanRuns.id, id))
    .limit(1);
  if (!scan) return null;

  const requests = await db
    .select()
    .from(detectedRequests)
    .where(eq(detectedRequests.scanId, scan.id));

  return { scan, requests };
}

export async function getScanWithRequestsByShareToken(
  shareToken: string,
): Promise<FullScanPayload | null> {
  if (!isDatabaseConfigured()) return null;
  const db = getDb();
  const [scan] = await db
    .select()
    .from(scanRuns)
    .where(eq(scanRuns.shareToken, shareToken))
    .limit(1);
  if (!scan) return null;

  const requests = await db
    .select()
    .from(detectedRequests)
    .where(eq(detectedRequests.scanId, scan.id));

  return { scan, requests };
}

export async function listRecentScans(limit = 12): Promise<ScanRunRecord[]> {
  if (!isDatabaseConfigured()) return [];
  const db = getDb();
  return db
    .select()
    .from(scanRuns)
    .orderBy(desc(scanRuns.createdAt))
    .limit(limit);
}
