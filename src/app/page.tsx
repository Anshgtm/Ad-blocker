import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  Blocks,
  Download,
  EyeOff,
  GitBranch,
  Layers,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AuditLauncher } from "@/components/cloakaudit/audit-launcher";
import { SiteHeader } from "@/components/cloakaudit/site-header";
import { listRecentScans } from "@/lib/scanner/persist-scan";

const DIFFERENTIATORS = [
  {
    icon: ShieldAlert,
    title: "B2B Pre-Consent Blind Spot",
    desc: "Ad-blockers don't audit your own site. CloakAudit loads pages cleanly without clicking Accept and proves what fires illegally first.",
  },
  {
    icon: GitBranch,
    title: "CNAME Cloaking & 1st-Party Proxies",
    desc: "Resolves recursive DNS CNAME chains (metrics.site.com → ad broker) and detects disguised /api/collect payload shapes.",
  },
  {
    icon: Layers,
    title: "Fourth-Party Piggyback Tracing",
    desc: "Uses Chrome DevTools call stacks to expose embedded widgets silently loading Meta, TikTok, or Criteo pixels.",
  },
  {
    icon: EyeOff,
    title: "Dark-Pattern & Broken Reject Audit",
    desc: "Clicks 'Reject All' in an automated second pass to prove whether tracking actually stops, plus checks visual button asymmetry & scroll locks.",
  },
  {
    icon: Sparkles,
    title: "Plain-English AI Remediation",
    desc: "Strips PII locally, then translates cryptic domains into human leak summaries and copy-paste consent-gating fixes.",
  },
];

async function RecentScansFeed() {
  await connection();
  const recent = await listRecentScans(8);

  if (recent.length === 0) {
    return (
      <Card className="border-zinc-800 bg-zinc-900/40">
        <CardContent className="p-8 text-center text-sm text-zinc-400">
          No audits recorded yet. Enter any public URL above or click{" "}
          <span className="text-amber-300 font-medium">Built-in Compliance Lab</span>{" "}
          to run your first live Playwright pre-consent audit.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {recent.map((scan) => {
        const grade = scan.aiSummaryJson?.complianceGrade || "—";
        const isFailed = scan.status === "failed";
        const badgeTone = isFailed
          ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
          : scan.riskScore <= 15
            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
            : scan.riskScore <= 59
              ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
              : "border-rose-500/40 bg-rose-500/10 text-rose-300";

        return (
          <Link key={scan.id} href={`/scans/${scan.id}`} className="group">
            <Card className="h-full border-zinc-800 bg-zinc-900/50 transition group-hover:border-emerald-500/40 group-hover:bg-zinc-900">
              <CardContent className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-zinc-100 truncate">
                      {scan.domain}
                    </span>
                    <Badge variant="outline" className={badgeTone}>
                      {isFailed ? "Failed" : `${scan.riskScore}/100 · ${grade}`}
                    </Badge>
                  </div>
                  <p className="text-xs text-zinc-400 truncate">
                    {isFailed && scan.errorMessage ? scan.errorMessage.slice(0, 90) : scan.url}
                  </p>
                  <div className="flex flex-wrap gap-3 text-[11px] font-mono text-zinc-500">
                    <span>{scan.preConsentCount} pre-consent</span>
                    <span>{scan.cnameCloakedCount} CNAME</span>
                    <span>{scan.fingerprintingCount} FP APIs</span>
                  </div>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-500 transition group-hover:text-emerald-400" />
              </CardContent>
            </Card>
          </Link>
        );
      })}
    </div>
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

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-zinc-950 text-zinc-100">
      <Suspense fallback={<SiteHeader aiGatewayConfigured={false} />}>
        <HeaderWithStatus />
      </Suspense>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 space-y-12">
        {/* Hero & Live Auditor */}
        <section className="space-y-6">
          <div className="max-w-3xl space-y-3">
            <Badge
              variant="outline"
              className="border-emerald-500/30 bg-emerald-500/10 text-emerald-300 font-mono text-xs"
            >
              <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
              AI Privacy, Tracker Intelligence &amp; Pre-Consent Compliance
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-50 sm:text-5xl">
              See what trackers steal{" "}
              <span className="text-emerald-400">before users click Accept.</span>
            </h1>
            <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
              CloakAudit launches an isolated headless Chromium session to audit pre-consent
              network leaks, CNAME-cloaked subdomains, fourth-party piggyback chains,
              Canvas/WebGL fingerprinting, and manipulative cookie banners — then translates
              redacted telemetry into plain-English GDPR/CCPA fixes.
            </p>
          </div>

          <AuditLauncher />

          <div className="grid gap-3 md:grid-cols-2">
            <Link href="/extension" className="group">
              <Card className="border-cyan-500/25 bg-zinc-900/60 transition group-hover:border-cyan-400/50 group-hover:bg-zinc-900">
                <CardContent className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                      <Blocks className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                        Chrome &amp; Edge Blocker Extension (MV3)
                        <Badge className="bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[10px]">
                          Zero-Lag Shield
                        </Badge>
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Block ads, popups, CNAME trackers &amp; fingerprinting in your browser with AI Surgical Unbreak rules.
                      </p>
                    </div>
                  </div>
                  <Download className="h-4 w-4 shrink-0 text-zinc-400 group-hover:text-cyan-300" />
                </CardContent>
              </Card>
            </Link>

            <Link href="/monitoring" className="group">
              <Card className="border-purple-500/25 bg-zinc-900/60 transition group-hover:border-purple-400/50 group-hover:bg-zinc-900">
                <CardContent className="p-4 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-purple-500/30 bg-purple-500/10 text-purple-400">
                      <Radar className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                        Scheduled Monitoring &amp; Scan Diffs
                        <Badge className="bg-purple-500/15 text-purple-300 border border-purple-500/30 text-[10px]">
                          B2B SaaS
                        </Badge>
                      </div>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Re-scan saved domains and catch newly injected trackers or consent regressions across deploys.
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-400 group-hover:text-purple-300" />
                </CardContent>
              </Card>
            </Link>
          </div>
        </section>

        {/* Recent Audits */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-400" />
              Recent Compliance Audits
            </h2>
            <span className="text-xs text-zinc-500 font-mono">
              Persisted in PostgreSQL
            </span>
          </div>
          <Suspense
            fallback={
              <div className="grid gap-3 md:grid-cols-2">
                <Skeleton className="h-24 w-full bg-zinc-900" />
                <Skeleton className="h-24 w-full bg-zinc-900" />
              </div>
            }
          >
            <RecentScansFeed />
          </Suspense>
        </section>

        {/* Differentiation Grid */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <AlertOctagon className="h-4 w-4 text-amber-400" />
            <h2 className="text-lg font-semibold text-zinc-100">
              Beyond Static Filter Lists (Solving Brave &amp; uBlock Blind Spots)
            </h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DIFFERENTIATORS.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="border-zinc-800 bg-zinc-900/40">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-zinc-100 flex items-center gap-2">
                      <Icon className="h-4 w-4 text-emerald-400 shrink-0" />
                      {item.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-zinc-400 leading-relaxed">
                    {item.desc}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
