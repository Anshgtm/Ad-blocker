import { z } from "zod";

export type ScanStatus = "queued" | "running" | "completed" | "failed";
export type ScanProfile = "full" | "quick";
export type ScanPhase = "pre_consent" | "post_reject" | "post_accept";

export const TRACKER_CATEGORIES = [
  "advertising",
  "analytics",
  "session_replay",
  "fingerprinting",
  "social_pixel",
  "consent_cmp",
  "first_party_disguised",
  "essential_cdn",
  "unknown",
] as const;

export type TrackerCategory = (typeof TRACKER_CATEGORIES)[number];

export interface CookieSnapshot {
  name: string;
  domain: string;
  path: string;
  expires: number;
  httpOnly: boolean;
  secure: boolean;
  sameSite: "Strict" | "Lax" | "None";
  phase: ScanPhase;
  isTrackingCookie: boolean;
  redactedPreview: string;
  purposeHint: string;
}

export interface StorageSnapshot {
  storageType: "localStorage" | "sessionStorage";
  key: string;
  phase: ScanPhase;
  valueLength: number;
  valueShape: string;
  looksLikeIdentifier: boolean;
}

export interface FingerprintEvent {
  api: "canvas" | "webgl" | "audio" | "fonts" | "navigator";
  method: string;
  phase: ScanPhase;
  callerScript: string;
  count: number;
  detail: string;
}

export interface DarkPatternFlag {
  code:
    | "MISSING_REJECT_ALL"
    | "UNEQUAL_PROMINENCE"
    | "PRE_CHECKED_TOGGLES"
    | "SCROLL_BLOCKING_OVERLAY"
    | "NO_CONSENT_BANNER"
    | "REJECT_DOES_NOT_STOP_TRACKERS";
  severity: "critical" | "high" | "medium" | "low";
  title: string;
  description: string;
  evidence: string;
}

export interface DarkPatternAnalysis {
  bannerDetected: boolean;
  cmpVendor: string | null;
  bannerTextSnippet: string | null;
  hasAcceptAll: boolean;
  hasRejectAll: boolean;
  hasManagePreferences: boolean;
  acceptButtonStyle: {
    text: string;
    backgroundColor: string;
    color: string;
    areaPx: number;
  } | null;
  rejectButtonStyle: {
    text: string;
    backgroundColor: string;
    color: string;
    areaPx: number;
  } | null;
  visualAsymmetryRatio: number | null;
  preCheckedCount: number;
  scrollBlocked: boolean;
  flags: DarkPatternFlag[];
}

export interface RedactedPayloadShape {
  format: "json" | "form" | "query" | "text" | "empty";
  topLevelKeys: string[];
  queryKeys: string[];
  detectedSignals: string[];
  redactedSample: Record<string, string | number | boolean | null>;
  byteLength: number;
}

export const aiEndpointClassificationSchema = z.object({
  domain: z.string(),
  category: z.enum(TRACKER_CATEGORIES),
  vendorGuess: z.string().nullable(),
  isLikelyTracker: z.boolean(),
  confidence: z.number().min(0).max(1),
  plainEnglishPurpose: z.string(),
  leakedDataSummary: z.string(),
});

export type AiEndpointClassification = z.infer<
  typeof aiEndpointClassificationSchema
>;

export const aiRemediationItemSchema = z.object({
  title: z.string(),
  severity: z.enum(["critical", "high", "medium", "low"]),
  offendingScriptOrTag: z.string(),
  whyItMatters: z.string(),
  fixSummary: z.string(),
  codeSnippet: z.string(),
});

export const aiComplianceReportSchema = z.object({
  riskScore: z.number().int().min(0).max(100),
  complianceGrade: z.enum(["A", "B", "C", "D", "F"]),
  headline: z.string(),
  plainEnglishLeakSummary: z.string(),
  keyViolations: z.array(z.string()).max(8),
  gdprAndCcpaRisks: z.array(
    z.object({
      regulation: z.string(),
      articleOrSection: z.string(),
      finding: z.string(),
      severity: z.enum(["critical", "high", "medium", "low"]),
    }),
  ),
  remediationPlan: z.array(aiRemediationItemSchema).max(8),
  endpointClassifications: z.array(aiEndpointClassificationSchema).max(20),
});

export type AiComplianceReport = z.infer<typeof aiComplianceReportSchema>;

export interface DetectedRequestDTO {
  id: string;
  scanId: string;
  phase: ScanPhase;
  url: string;
  domain: string;
  etldPlusOne: string;
  cnameTarget: string | null;
  cnameChainJson: string[];
  isCnameCloaked: boolean;
  initiatorChainJson: string[];
  initiatorDepth: number;
  isFourthParty: boolean;
  piggybackedVia: string | null;
  resourceType: string;
  method: string;
  statusCode: number | null;
  category: TrackerCategory;
  vendorName: string | null;
  matchedFilterList: string | null;
  isTracker: boolean;
  isDisguisedFirstParty: boolean;
  isPreConsentViolation: boolean;
  leakedSignalsJson: string[];
  payloadShapeJson: RedactedPayloadShape | null;
  aiClassificationJson: AiEndpointClassification | null;
}
