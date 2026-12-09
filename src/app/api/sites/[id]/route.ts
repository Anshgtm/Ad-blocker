import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { monitoredSites } from "@/db/schema";
import { createAndExecuteScan } from "@/lib/scanner/persist-scan";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isDatabaseConfigured()) {
    return Response.json({ error: "Database not configured" }, { status: 500 });
  }
  const { id } = await params;
  const db = getDb();
  const [site] = await db
    .select()
    .from(monitoredSites)
    .where(eq(monitoredSites.id, id))
    .limit(1);

  if (!site) {
    return Response.json({ error: "Monitored site not found" }, { status: 404 });
  }

  const res = await createAndExecuteScan({
    url: site.url,
    scanProfile: "full",
    builtInDemoOrigin: request.nextUrl.origin,
  });

  await db
    .update(monitoredSites)
    .set({ lastScanId: res.scanId })
    .where(eq(monitoredSites.id, site.id));

  return Response.json(res, { status: 201 });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isDatabaseConfigured()) {
    return Response.json({ error: "Database not configured" }, { status: 500 });
  }
  const { id } = await params;
  await getDb().delete(monitoredSites).where(eq(monitoredSites.id, id));
  return Response.json({ deleted: true });
}
