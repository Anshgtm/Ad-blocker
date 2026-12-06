import Link from "next/link";
import { ShieldCheck, FlaskConical, Activity } from "lucide-react";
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
              href="/demo-site"
              className="transition hover:text-zinc-100 flex items-center gap-1.5"
            >
              <FlaskConical className="h-3.5 w-3.5 text-amber-400" />
              Compliance Lab Target
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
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
            {aiGatewayConfigured ? "AI Gateway Connected" : "Deterministic Policy Engine"}
          </Badge>
        </div>
      </div>
    </header>
  );
}
