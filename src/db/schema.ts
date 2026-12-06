import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";
import type {
  AiComplianceReport,
  AiEndpointClassification,
  CookieSnapshot,
  DarkPatternAnalysis,
  FingerprintEvent,
  RedactedPayloadShape,
  StorageSnapshot,
} from "@/lib/types";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  clerkUserId: text("clerk_user_id").unique(),
  email: text("email").notNull().unique(),
  name: text("name"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const workspaces = pgTable("workspaces", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  planTier: text("plan_tier").notNull().default("free"),
  monthlyScanLimit: integer("monthly_scan_limit").notNull().default(25),
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const workspaceMembers = pgTable("workspace_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull().default("member"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const monitoredSites = pgTable("monitored_sites", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id, {
    onDelete: "cascade",
  }),
  domain: text("domain").notNull(),
  url: text("url").notNull(),
  scheduleFrequency: text("schedule_frequency").notNull().default("manual"),
  alertWebhook: text("alert_webhook"),
  alertEmail: text("alert_email"),
  lastScanId: uuid("last_scan_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const scanRuns = pgTable("scan_runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id, {
    onDelete: "set null",
  }),
  siteId: uuid("site_id").references(() => monitoredSites.id, {
    onDelete: "set null",
  }),
  shareToken: text("share_token").notNull().unique(),
  url: text("url").notNull(),
  finalUrl: text("final_url"),
  domain: text("domain").notNull(),
  status: text("status").notNull().default("queued"),
  scanProfile: text("scan_profile").notNull().default("full"),
  errorMessage: text("error_message"),
  riskScore: integer("risk_score").notNull().default(0),
  preConsentCount: integer("pre_consent_count").notNull().default(0),
  postRejectCount: integer("post_reject_count").notNull().default(0),
  postAcceptCount: integer("post_accept_count").notNull().default(0),
  rejectWorks: boolean("reject_works"),
  cnameCloakedCount: integer("cname_cloaked_count").notNull().default(0),
  fourthPartyCount: integer("fourth_party_count").notNull().default(0),
  disguisedFirstPartyCount: integer("disguised_first_party_count")
    .notNull()
    .default(0),
  fingerprintingCount: integer("fingerprinting_count").notNull().default(0),
  darkPatternFlagsJson: jsonb("dark_pattern_flags_json")
    .$type<DarkPatternAnalysis | null>()
    .default(null),
  leakedDataSummaryJson: jsonb("leaked_data_summary_json")
    .$type<string[]>()
    .default([])
    .notNull(),
  cookiesPreJson: jsonb("cookies_pre_json")
    .$type<CookieSnapshot[]>()
    .default([])
    .notNull(),
  cookiesPostJson: jsonb("cookies_post_json")
    .$type<CookieSnapshot[]>()
    .default([])
    .notNull(),
  storagePreJson: jsonb("storage_pre_json")
    .$type<StorageSnapshot[]>()
    .default([])
    .notNull(),
  storagePostJson: jsonb("storage_post_json")
    .$type<StorageSnapshot[]>()
    .default([])
    .notNull(),
  fingerprintsJson: jsonb("fingerprints_json")
    .$type<FingerprintEvent[]>()
    .default([])
    .notNull(),
  aiSummaryJson: jsonb("ai_summary_json")
    .$type<AiComplianceReport | null>()
    .default(null),
  aiMode: text("ai_mode").notNull().default("heuristic"),
  durationMs: integer("duration_ms"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

export const detectedRequests = pgTable("detected_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  scanId: uuid("scan_id")
    .notNull()
    .references(() => scanRuns.id, { onDelete: "cascade" }),
  phase: text("phase").notNull().default("pre_consent"),
  url: text("url").notNull(),
  domain: text("domain").notNull(),
  etldPlusOne: text("etld_plus_one").notNull(),
  cnameTarget: text("cname_target"),
  cnameChainJson: jsonb("cname_chain_json")
    .$type<string[]>()
    .default([])
    .notNull(),
  isCnameCloaked: boolean("is_cname_cloaked").notNull().default(false),
  initiatorChainJson: jsonb("initiator_chain_json")
    .$type<string[]>()
    .default([])
    .notNull(),
  initiatorDepth: integer("initiator_depth").notNull().default(0),
  isFourthParty: boolean("is_fourth_party").notNull().default(false),
  piggybackedVia: text("piggybacked_via"),
  resourceType: text("resource_type").notNull().default("other"),
  method: text("method").notNull().default("GET"),
  statusCode: integer("status_code"),
  category: text("category").notNull().default("unknown"),
  vendorName: text("vendor_name"),
  matchedFilterList: text("matched_filter_list"),
  isTracker: boolean("is_tracker").notNull().default(false),
  isDisguisedFirstParty: boolean("is_disguised_first_party")
    .notNull()
    .default(false),
  isPreConsentViolation: boolean("is_pre_consent_violation")
    .notNull()
    .default(false),
  leakedSignalsJson: jsonb("leaked_signals_json")
    .$type<string[]>()
    .default([])
    .notNull(),
  payloadShapeJson: jsonb("payload_shape_json")
    .$type<RedactedPayloadShape | null>()
    .default(null),
  aiClassificationJson: jsonb("ai_classification_json")
    .$type<AiEndpointClassification | null>()
    .default(null),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const unbreakRules = pgTable("unbreak_rules", {
  id: uuid("id").defaultRandom().primaryKey(),
  workspaceId: uuid("workspace_id").references(() => workspaces.id, {
    onDelete: "cascade",
  }),
  sitePattern: text("site_pattern").notNull(),
  pathPattern: text("path_pattern").notNull(),
  allowedDomain: text("allowed_domain").notNull(),
  reason: text("reason").notNull(),
  createdByAi: boolean("created_by_ai").notNull().default(true),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type ScanRunRecord = typeof scanRuns.$inferSelect;
export type NewScanRunRecord = typeof scanRuns.$inferInsert;
export type DetectedRequestRecord = typeof detectedRequests.$inferSelect;
export type NewDetectedRequestRecord = typeof detectedRequests.$inferInsert;
