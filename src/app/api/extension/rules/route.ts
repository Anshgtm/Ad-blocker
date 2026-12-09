import { desc } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { unbreakRules } from "@/db/schema";
import {
  COSMETIC_AD_SELECTORS,
  getExtensionBlockTemplates,
} from "@/lib/extension/blocklist";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const createRuleSchema = z.object({
  sitePattern: z.string().min(1).max(255),
  pathPattern: z.string().min(1).max(255).default("/*"),
  allowedDomain: z.string().min(1).max(255),
  reason: z.string().min(1).max(500),
  createdByAi: z.boolean().optional().default(false),
});

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  const rules = isDatabaseConfigured()
    ? await getDb()
        .select()
        .from(unbreakRules)
        .orderBy(desc(unbreakRules.createdAt))
        .limit(100)
    : [];

  return Response.json(
    {
      unbreakRules: rules,
      blockTemplates: getExtensionBlockTemplates(),
      cosmeticSelectors: COSMETIC_AD_SELECTORS,
      disguisedBeaconPatterns: [
        "/api/collect",
        "/_t",
        "/_telemetry",
        "/g/collect",
        "/v1/t",
        "/v1/p",
        "/api/demo-collect",
      ],
    },
    { headers: CORS_HEADERS },
  );
}

export async function POST(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return Response.json(
      { error: "DATABASE_URL is not configured." },
      { status: 500, headers: CORS_HEADERS },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createRuleSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message || "Invalid rule payload" },
      { status: 400, headers: CORS_HEADERS },
    );
  }

  const cleanDomain = parsed.data.allowedDomain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0];
  const cleanSite = parsed.data.sitePattern
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0];

  const [created] = await getDb()
    .insert(unbreakRules)
    .values({
      sitePattern: cleanSite,
      pathPattern: parsed.data.pathPattern.startsWith("/")
        ? parsed.data.pathPattern
        : `/${parsed.data.pathPattern}`,
      allowedDomain: cleanDomain,
      reason: parsed.data.reason,
      createdByAi: parsed.data.createdByAi,
      active: true,
    })
    .returning();

  return Response.json({ rule: created }, { status: 201, headers: CORS_HEADERS });
}
