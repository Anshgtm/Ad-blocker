import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SiteHeader } from "@/components/cloakaudit/site-header";
import { ScanReportView } from "@/components/cloakaudit/scan-report-view";
import { Skeleton } from "@/components/ui/skeleton";
import { getScanWithRequestsByShareToken } from "@/lib/scanner/persist-scan";

async function SharedReportContent({
  params,
}: {
  params: Promise<{ shareToken: string }>;
}) {
  await connection();
  const { shareToken } = await params;
  const data = await getScanWithRequestsByShareToken(shareToken);
  if (!data) {
    notFound();
  }

  return (
    <ScanReportView
      scan={data.scan}
      requests={data.requests}
      isPublicShareView
    />
  );
}

async function HeaderWithStatus() {
  await connection();
  const aiGatewayConfigured = Boolean(
    process.env.AI_GATEWAY_API_KEY?.trim() ||
      process.env.VERCEL_OIDC_TOKEN?.trim(),
  );
  return <SiteHeader aiGatewayConfigured={aiGatewayConfigured} />;
}

export default function SharedReportPage({
  params,
}: {
  params: Promise<{ shareToken: string }>;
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
        <SharedReportContent params={params} />
      </Suspense>
    </div>
  );
}
