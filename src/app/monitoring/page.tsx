import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { detectedRequests, monitoredSites, scanRuns } from "@/db/schema";
import { computeScanDiff } from "@/lib/scanner/diff";
import { SiteHeader } from "@/components/cloakaudit/site-header";
import {
  MonitoringClient,
  type MonitoredSiteEntry,
} from "@/components/cloakaudit/monitoring-client";
import { Skeleton } from "@/components/ui/skeleton";

async function MonitoringLoader() {
  await connection();
  let enriched: MonitoredSiteEntry[] = [];

  if (isDatabaseConfigured()) {
    const db = getDb();
    const sites = await db
      .select()
      .from(monitoredSites)
      .orderBy(desc(monitoredSites.createdAt))
      .limit(50);

    enriched = await Promise.all(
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
  }

  return <MonitoringClient initialSites={enriched} />;
}

async function HeaderWithStatus() {
  await connection();
  const aiGatewayConfigured = Boolean(
    process.env.AI_GATEWAY_API_KEY?.trim() ||
      process.env.VERCEL_OIDC_TOKEN?.trim(),
  );
  return <SiteHeader aiGatewayConfigured={aiGatewayConfigured} />;
}

export default function MonitoringPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Suspense fallback={<SiteHeader aiGatewayConfigured={false} />}>
        <HeaderWithStatus />
      </Suspense>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Suspense
          fallback={
            <div className="space-y-4">
              <Skeleton className="h-36 w-full bg-zinc-900" />
              <Skeleton className="h-48 w-full bg-zinc-900" />
            </div>
          }
        >
          <MonitoringLoader />
        </Suspense>
      </main>
    </div>
  );
}
