import { metric } from "@vercel/functions";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { unbreakRules } from "@/db/schema";
import { diagnoseBrokenSiteAndGenerateUnbreakRule } from "@/lib/ai/unbreaker";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const unbreakSchema = z.object({
  siteUrl: z.string().min(1).max(2048),
  blockedDomains: z.array(z.string()).max(80),
  failedRequests: z.array(z.string()).max(40).optional(),
  consoleErrors: z.array(z.string()).max(40).optional(),
  pageFeatureHint: z.string().max(400).optional(),
});

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  let outcome = "error";

  try {
    const body = await request.json().catch(() => null);
    const parsed = unbreakSchema.safeParse(body);
    if (!parsed.success) {
      outcome = "validation_error";
      return Response.json(
        { error: parsed.error.issues[0]?.message || "Invalid unbreak payload" },
        { status: 400, headers: CORS_HEADERS },
      );
    }

    const { recommendation, aiMode } =
      await diagnoseBrokenSiteAndGenerateUnbreakRule(parsed.data);

    let siteHost = "unknown";
    try {
      siteHost = new URL(parsed.data.siteUrl).hostname.toLowerCase();
    } catch {
      siteHost = parsed.data.siteUrl.split("/")[0].toLowerCase();
    }

    let persistedRule = null;
    if (isDatabaseConfigured()) {
      const [inserted] = await getDb()
        .insert(unbreakRules)
        .values({
          sitePattern: siteHost,
          pathPattern: recommendation.pathPattern,
          allowedDomain: recommendation.recommendedDomain,
          reason: recommendation.reason,
          createdByAi: true,
          active: true,
        })
        .returning();
      persistedRule = inserted;
    }

    outcome = "success";
    metric("extension.unbreak", 1, { outcome: "success", ai_mode: aiMode });

    // Ready-to-install Chrome declarativeNetRequest dynamic allow rule
    const dnrRule = {
      id: Math.floor(100000 + Math.random() * 800000),
      priority: 100,
      action: { type: "allow" },
      condition: {
        urlFilter: `||${recommendation.recommendedDomain}^`,
        initiatorDomains: [siteHost],
      },
    };

    return Response.json(
      {
        rule: persistedRule,
        recommendation,
        aiMode,
        dnrRule,
      },
      { status: 201, headers: CORS_HEADERS },
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to diagnose site breakage";
    metric("extension.unbreak", 1, { outcome: "error" });
    return Response.json(
      { error: message },
      { status: 500, headers: CORS_HEADERS },
    );
  } finally {
    metric(
      "extension.unbreak_duration_ms",
      Math.round(performance.now() - startedAt),
      { outcome },
    );
  }
}
