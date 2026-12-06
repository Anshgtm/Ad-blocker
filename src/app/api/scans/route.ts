import { metric } from "@vercel/functions";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { createAndExecuteScan, listRecentScans } from "@/lib/scanner/persist-scan";

const createScanSchema = z.object({
  url: z.string().min(1, "URL is required").max(2048),
  scanProfile: z.enum(["full", "quick"]).optional().default("full"),
});

export async function GET() {
  try {
    const scans = await listRecentScans(20);
    return Response.json({ scans });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load scans";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const startedAt = performance.now();
  let outcome = "error";

  try {
    const body = await request.json().catch(() => null);
    const parsed = createScanSchema.safeParse(body);
    if (!parsed.success) {
      outcome = "validation_error";
      return Response.json(
        { error: parsed.error.issues[0]?.message || "Invalid request payload" },
        { status: 400 },
      );
    }

    const builtInDemoOrigin =
      process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;

    const result = await createAndExecuteScan({
      url: parsed.data.url,
      scanProfile: parsed.data.scanProfile,
      builtInDemoOrigin,
    });

    outcome = "success";
    metric("scan.completed", 1, {
      outcome: "success",
      ai_mode: result.aiMode,
      profile: parsed.data.scanProfile,
    });

    return Response.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Audit scan failed";
    const isClientBlocked =
      /prohibited|invalid url|credentials|unable to resolve|only http/i.test(
        message,
      );
    outcome = isClientBlocked ? "blocked_target" : "error";
    metric("scan.completed", 1, { outcome });
    return Response.json(
      { error: message },
      { status: isClientBlocked ? 400 : 500 },
    );
  } finally {
    metric("scan.duration_ms", Math.round(performance.now() - startedAt), {
      outcome,
    });
  }
}
