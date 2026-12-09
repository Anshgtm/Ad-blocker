import { desc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { detectedRequests, monitoredSites, scanRuns } from "@/db/schema";
import { computeScanDiff } from "@/lib/scanner/diff";
import { createAndExecuteScan } from "@/lib/scanner/persist-scan";
import { validateTargetUrl } from "@/lib/security/ssrf";

const createSiteSchema = z.object({
  url: z.string().min(1).max(2048),
  scheduleFrequency: z.enum(["manual", "daily", "weekly"]).default("weekly"),
  alertEmail: z.string().email().optional().or(z.literal("")),
  runInitialScan: z.boolean().optional().default(true),
});

export async function GET() {
  if (!isDatabaseConfigured()) {
    return Response.json({ sites: [] });
  }

  const db = getDb();
  const sites = await db
    .select()
    .from(monitoredSites)
    .orderBy(desc(monitoredSites.createdAt))
    .limit(50);

  const enriched = await Promise.all(
    sites.map(async (site) => {
      const domainScans = await db
        .select()
        .from(scanRuns)
        .where(eq(scanRuns.domain, site.domain))
        .orderBy(desc(scanRuns.createdAt))
        .limit(2);

      const latestScan = domainScans[0] ?? null;
      const previousScan = domainScans[1] ?? null;
      let diff = null;

      if (latestScan && previousScan) {
        const [latestReqs, prevReqs] = await Promise.all([
          db
            .select()
            .from(detectedRequests)
            .where(eq(detectedRequests.scanId, latestScan.id)),
          db
            .select()
            .from(detectedRequests)
            .where(eq(detectedRequests.scanId, previousScan.id)),
        ]);
        diff = computeScanDiff(latestScan, latestReqs, previousScan, prevReqs);
      }

      return { site, latestScan, previousScan, diff };
    }),
  );

  return Response.json({ sites: enriched });
}

export async function POST(request: NextRequest) {
  if (!isDatabaseConfigured()) {
    return Response.json({ error: "Database not configured" }, { status: 500 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSiteSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message || "Invalid site payload" },
      { status: 400 },
    );
  }

  try {
    const validated = await validateTargetUrl(parsed.data.url, {
      builtInDemoOrigin: request.nextUrl.origin,
    });

    const db = getDb();
    const [site] = await db
      .insert(monitoredSites)
      .values({
        domain: validated.hostname,
        url: validated.normalizedUrl.toString(),
        scheduleFrequency: parsed.data.scheduleFrequency,
        alertEmail: parsed.data.alertEmail || null,
      })
      .returning();

    let scanResult: { scanId: string; shareToken: string } | null = null;
    if (parsed.data.runInitialScan) {
      scanResult = await createAndExecuteScan({
        url: site.url,
        scanProfile: "full",
        builtInDemoOrigin: request.nextUrl.origin,
      });

      await db
        .update(monitoredSites)
        .set({ lastScanId: scanResult.scanId })
        .where(eq(monitoredSites.id, site.id));
    }

    return Response.json({ site, scanResult }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to add monitored site";
    return Response.json({ error: msg }, { status: 400 });
  }
}
