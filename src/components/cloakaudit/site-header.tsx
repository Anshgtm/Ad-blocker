import Link from "next/link";
import {
  Activity,
  Blocks,
  FlaskConical,
  Radar,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function SiteHeader({
  aiGatewayConfigured,
}: {
  aiGatewayConfigured?: boolean;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md print:hidden">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 transition group-hover:border-emerald-400/60">
              <ShieldCheck className="h-4.5 w-4.5" />
            </span>
            <span className="font-semibold tracking-tight text-zinc-100">
              Cloak<span className="text-emerald-400">Audit</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-5 text-sm text-zinc-400 md:flex">
            <Link
              href="/"
              className="transition hover:text-zinc-100 flex items-center gap-1.5"
            >
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              Live Auditor
            </Link>
            <Link
              href="/extension"
              className="transition hover:text-zinc-100 flex items-center gap-1.5"
            >
              <Blocks className="h-3.5 w-3.5 text-cyan-400" />
              Chrome Extension &amp; Blocker
            </Link>
            <Link
              href="/monitoring"
              className="transition hover:text-zinc-100 flex items-center gap-1.5"
            >
              <Radar className="h-3.5 w-3.5 text-purple-400" />
              Monitoring &amp; Diffs
            </Link>
            <Link
              href="/demo-site"
              className="transition hover:text-zinc-100 flex items-center gap-1.5"
            >
              <FlaskConical className="h-3.5 w-3.5 text-amber-400" />
              Compliance Lab
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/extension"
            className="md:hidden inline-flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-300"
          >
            <Blocks className="h-3 w-3" />
            Extension
          </Link>
          <Badge
            variant="outline"
            className={
              aiGatewayConfigured
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs"
                : "border-zinc-700 bg-zinc-900 text-zinc-300 text-xs"
            }
          >
            <span
              className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${
                aiGatewayConfigured ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            {aiGatewayConfigured ? "AI Gateway Connected" : "Deterministic Engine"}
          </Badge>
        </div>
      </div>
    </header>
  );
}
