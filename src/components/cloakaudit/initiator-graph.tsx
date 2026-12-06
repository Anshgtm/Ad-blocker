"use client";

import { ArrowRight, GitBranch, Layers, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { DetectedRequestRecord } from "@/db/schema";

interface InitiatorGraphProps {
  siteDomain: string;
  requests: DetectedRequestRecord[];
  onSelectRequest: (req: DetectedRequestRecord) => void;
}

export function InitiatorChainGraph({
  siteDomain,
  requests,
  onSelectRequest,
}: InitiatorGraphProps) {
  const trackerChains = requests
    .filter((r) => r.isTracker || r.isCnameCloaked || r.isDisguisedFirstParty)
    .slice(0, 18);

  if (trackerChains.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-8 text-center text-sm text-zinc-400">
        No tracker initiator chains were triggered during this scan.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
        <span className="flex items-center gap-1.5">
          <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
          Script execution provenance captured via Chrome DevTools Protocol call stacks
        </span>
        <span>Click any chain to inspect redacted payload & headers</span>
      </div>

      <div className="space-y-2.5">
        {trackerChains.map((req) => {
          const chain =
            req.initiatorChainJson.length > 0
              ? req.initiatorChainJson
              : [siteDomain, req.domain];
          return (
            <button
              key={req.id}
              type="button"
              onClick={() => onSelectRequest(req)}
              className="w-full text-left rounded-xl border border-zinc-800 bg-zinc-950/70 p-3.5 transition hover:border-emerald-500/40 hover:bg-zinc-900/70 cursor-pointer"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={
                      req.isPreConsentViolation
                        ? "border-rose-500/40 bg-rose-500/10 text-rose-300 text-[11px]"
                        : "border-zinc-700 text-zinc-300 text-[11px]"
                    }
                  >
                    {req.phase.replace("_", " ")}
                  </Badge>
                  <span className="text-xs font-medium text-zinc-200">
                    {req.vendorName || req.domain}
                  </span>
                  {req.isFourthParty && (
                    <Badge className="bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px]">
                      <Layers className="mr-1 h-3 w-3" />
                      4th-Party Piggyback
                    </Badge>
                  )}
                  {req.isCnameCloaked && (
                    <Badge className="bg-purple-500/15 text-purple-300 border border-purple-500/30 text-[10px]">
                      <ShieldAlert className="mr-1 h-3 w-3" />
                      CNAME → {req.cnameTarget}
                    </Badge>
                  )}
                </div>
                <span className="font-mono text-[11px] text-zinc-500">
                  {req.method} · {req.resourceType}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                {chain.map((node, i) => {
                  const isLast = i === chain.length - 1;
                  const isOrigin = i === 0;
                  return (
                    <span key={`${req.id}-${node}-${i}`} className="inline-flex items-center gap-1.5">
                      <span
                        className={`rounded-md border px-2 py-0.5 ${
                          isOrigin
                            ? "border-zinc-700 bg-zinc-900 text-zinc-300"
                            : isLast
                              ? "border-rose-500/40 bg-rose-950/40 text-rose-200"
                              : "border-amber-500/40 bg-amber-950/30 text-amber-200"
                        }`}
                      >
                        {node}
                      </span>
                      {!isLast && <ArrowRight className="h-3.5 w-3.5 text-zinc-600" />}
                    </span>
                  );
                })}
                {req.isCnameCloaked && req.cnameTarget && (
                  <>
                    <ArrowRight className="h-3.5 w-3.5 text-purple-400" />
                    <span className="rounded-md border border-purple-500/40 bg-purple-950/40 px-2 py-0.5 text-purple-200">
                      CNAME: {req.cnameTarget}
                    </span>
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
