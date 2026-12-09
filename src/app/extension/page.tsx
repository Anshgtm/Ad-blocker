import { Suspense } from "react";
import { desc } from "drizzle-orm";
import { connection } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { unbreakRules } from "@/db/schema";
import {
  COSMETIC_AD_SELECTORS,
  getExtensionBlockTemplates,
} from "@/lib/extension/blocklist";
import { SiteHeader } from "@/components/cloakaudit/site-header";
import { ExtensionHubClient } from "@/components/cloakaudit/extension-hub-client";
import { Skeleton } from "@/components/ui/skeleton";

async function ExtensionHubLoader() {
  await connection();
  const rules = isDatabaseConfigured()
    ? await getDb()
        .select()
        .from(unbreakRules)
        .orderBy(desc(unbreakRules.createdAt))
        .limit(100)
    : [];

  return (
    <ExtensionHubClient
      initialRules={rules}
      blockTemplates={getExtensionBlockTemplates()}
      cosmeticSelectorsCount={COSMETIC_AD_SELECTORS.length}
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

export default function ExtensionPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <Suspense fallback={<SiteHeader aiGatewayConfigured={false} />}>
        <HeaderWithStatus />
      </Suspense>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Suspense
          fallback={
            <div className="space-y-4">
              <Skeleton className="h-56 w-full bg-zinc-900" />
              <Skeleton className="h-64 w-full bg-zinc-900" />
            </div>
          }
        >
          <ExtensionHubLoader />
        </Suspense>
      </main>
    </div>
  );
}
