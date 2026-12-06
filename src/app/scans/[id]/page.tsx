import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SiteHeader } from "@/components/cloakaudit/site-header";
import { ScanReportView } from "@/components/cloakaudit/scan-report-view";
import { Skeleton } from "@/components/ui/skeleton";
import { getScanWithRequestsById } from "@/lib/scanner/persist-scan";

async function ScanContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    notFound();
  }

  const data = await getScanWithRequestsById(id);
  if (!data) {
    notFound();
  }

  return <ScanReportView scan={data.scan} requests={data.requests} />;
}

async function HeaderWithStatus() {
  await connection();
  const aiGatewayConfigured = Boolean(
    process.env.AI_GATEWAY_API_KEY?.trim() ||
      process.env.VERCEL_OIDC_TOKEN?.trim(),
  );
  return <SiteHeader aiGatewayConfigured={aiGatewayConfigured} />;
}

export default function ScanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Suspense fallback={<SiteHeader aiGatewayConfigured={false} />}>
        <HeaderWithStatus />
      </Suspense>
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-4">
            <Skeleton className="h-10 w-64 bg-zinc-900" />
            <Skeleton className="h-64 w-full bg-zinc-900" />
          </div>
        }
      >
        <ScanContent params={params} />
      </Suspense>
    </div>
  );
}
