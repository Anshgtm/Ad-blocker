"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Code2,
  Cookie,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Fingerprint,
  GitBranch,
  Layers,
  Lock,
  Printer,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { DetectedRequestRecord, ScanRunRecord } from "@/db/schema";
import { InitiatorChainGraph } from "./initiator-graph";
import { ConsentComparisonChart, RiskScoreGauge } from "./risk-gauge";

type RequestFilter =
  | "all"
  | "pre_violations"
  | "cname"
  | "disguised"
  | "fourth_party";

export function ScanReportView({
  scan,
  requests,
  isPublicShareView = false,
}: {
  scan: ScanRunRecord;
  requests: DetectedRequestRecord[];
  isPublicShareView?: boolean;
}) {
  const [filter, setFilter] = useState<RequestFilter>("all");
  const [search, setSearch] = useState("");
  const [selectedRequest, setSelectedRequest] =
    useState<DetectedRequestRecord | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [copiedSnippetIdx, setCopiedSnippetIdx] = useState<number | null>(null);

  const ai = scan.aiSummaryJson;
  const dark = scan.darkPatternFlagsJson;

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (filter === "pre_violations" && !r.isPreConsentViolation) return false;
      if (filter === "cname" && !r.isCnameCloaked) return false;
      if (filter === "disguised" && !r.isDisguisedFirstParty) return false;
      if (filter === "fourth_party" && !r.isFourthParty) return false;
      if (q) {
        const hay = `${r.domain} ${r.url} ${r.vendorName || ""} ${r.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requests, filter, search]);

  async function handleCopyShareLink() {
    const shareUrl = `${window.location.origin}/r/${scan.shareToken}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  }

  async function handleCopySnippet(snippet: string, idx: number) {
    await navigator.clipboard.writeText(snippet);
    setCopiedSnippetIdx(idx);
    setTimeout(() => setCopiedSnippetIdx(null), 1800);
  }

  const allCookies = useMemo(
    () => [...scan.cookiesPreJson, ...scan.cookiesPostJson],
    [scan.cookiesPreJson, scan.cookiesPostJson],
  );
  const allStorage = useMemo(
    () => [...scan.storagePreJson, ...scan.storagePostJson],
    [scan.storagePreJson, scan.storagePostJson],
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-100 transition"
          >
            <ArrowLeft className="h-4 w-4" />
            {isPublicShareView ? "Run Your Own Audit" : "Back to Auditor"}
          </Link>
          <Separator orientation="vertical" className="h-4 bg-zinc-800" />
          <span className="font-mono text-xs text-zinc-400">
            Scan ID: {scan.id.slice(0, 8)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleCopyShareLink()}
            className="border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            {copiedShare ? (
              <>
                <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
                Copied Share URL
              </>
            ) : (
              <>
                <Share2 className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
                Share Report
              </>
            )}
          </Button>
          <a
            href={`/api/reports/${scan.shareToken}?format=markdown`}
            className="inline-flex h-8 items-center rounded-md border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition"
          >
            <FileText className="mr-1.5 h-3.5 w-3.5 text-cyan-400" />
            Export .MD
          </a>
          <a
            href={`/api/reports/${scan.shareToken}?format=json`}
            className="inline-flex h-8 items-center rounded-md border border-zinc-700 bg-zinc-900 px-3 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition"
          >
            <Download className="mr-1.5 h-3.5 w-3.5 text-amber-400" />
            Export .JSON
          </a>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            <Printer className="mr-1.5 h-3.5 w-3.5" />
            Print / PDF
          </Button>
        </div>
      </div>

      {/* Mode Notice */}
      {scan.aiMode === "heuristic" && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
            <span>
              Analyzed using CloakAudit&apos;s deterministic policy engine on real Playwright network &amp; DOM telemetry. Add{" "}
              <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-amber-300">
                AI_GATEWAY_API_KEY
              </code>{" "}
              or connect Vercel OIDC for LLM-synthesized compliance enrichment.
            </span>
          </div>
          <Badge variant="outline" className="border-amber-500/40 text-amber-300">
            Deterministic Mode
          </Badge>
        </div>
      )}

      {/* Target Header + Summary */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8 border-zinc-800 bg-zinc-900/60">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge
                  variant="outline"
                  className="border-emerald-500/30 bg-emerald-500/10 text-emerald-300 font-mono"
                >
                  {scan.domain}
                </Badge>
                <Badge variant="outline" className="border-zinc-700 text-zinc-400">
                  {scan.scanProfile === "full"
                    ? "Full Pre + Post Consent"
                    : "Quick Pre-Consent"}
                </Badge>
                {scan.durationMs && (
                  <span className="text-xs font-mono text-zinc-500">
                    {(scan.durationMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>
              <a
                href={scan.finalUrl || scan.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200"
              >
                {scan.url}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <CardTitle className="mt-2 text-xl sm:text-2xl text-zinc-50 leading-snug">
              {ai?.headline || `Privacy & Pre-Consent Audit for ${scan.domain}`}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-4">
              <div className="text-xs font-medium uppercase tracking-wider text-emerald-400 mb-1.5 flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5" />
                Plain-English Leak Summary
              </div>
              <p className="text-sm leading-relaxed text-zinc-200">
                {ai?.plainEnglishLeakSummary ||
                  "Audit completed. Review detected requests, cookies, and consent banner analysis below."}
              </p>
            </div>

            {scan.leakedDataSummaryJson.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  Key Compliance Findings
                </h3>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {scan.leakedDataSummaryJson.slice(0, 6).map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-lg border border-zinc-800/80 bg-zinc-950/50 p-2.5 text-xs text-zinc-300"
                    >
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4 border-zinc-800 bg-zinc-900/60 flex flex-col justify-between">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-zinc-300 flex items-center justify-between">
              <span>Compliance Risk Score</span>
              <Lock className="h-4 w-4 text-emerald-400" />
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RiskScoreGauge
              score={scan.riskScore}
              grade={ai?.complianceGrade || "C"}
            />
            <Separator className="bg-zinc-800" />
            <div>
              <p className="text-xs font-medium text-zinc-400 mb-1">
                Tracker Activity by Consent Phase
              </p>
              <ConsentComparisonChart
                preConsentCount={scan.preConsentCount}
                postRejectCount={scan.postRejectCount}
                postAcceptCount={scan.postAcceptCount}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Telemetry KPI Strip */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardContent className="p-4">
            <p className="text-[11px] text-zinc-400 uppercase tracking-wider">
              Pre-Consent Leaks
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-rose-400">
              {scan.preConsentCount}
            </p>
          </CardContent>
        </Card>
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardContent className="p-4">
            <p className="text-[11px] text-zinc-400 uppercase tracking-wider">
              CNAME Cloaked
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-purple-400">
              {scan.cnameCloakedCount}
            </p>
          </CardContent>
        </Card>
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardContent className="p-4">
            <p className="text-[11px] text-zinc-400 uppercase tracking-wider">
              4th-Party Piggyback
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-amber-400">
              {scan.fourthPartyCount}
            </p>
          </CardContent>
        </Card>
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardContent className="p-4">
            <p className="text-[11px] text-zinc-400 uppercase tracking-wider">
              Disguised 1st-Party
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-cyan-400">
              {scan.disguisedFirstPartyCount}
            </p>
          </CardContent>
        </Card>
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardContent className="p-4">
            <p className="text-[11px] text-zinc-400 uppercase tracking-wider">
              Fingerprinting APIs
            </p>
            <p className="mt-1 text-2xl font-bold font-mono text-orange-400">
              {scan.fingerprintingCount}
            </p>
          </CardContent>
        </Card>
        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardContent className="p-4">
            <p className="text-[11px] text-zinc-400 uppercase tracking-wider">
              Reject All Works?
            </p>
            <p className="mt-1 text-lg font-semibold font-mono">
              {scan.rejectWorks === null ? (
                <span className="text-zinc-400">Not Found</span>
              ) : scan.rejectWorks ? (
                <span className="text-emerald-400">Yes (Clean)</span>
              ) : (
                <span className="text-rose-400">No (Leaks)</span>
              )}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Inspection Tabs */}
      <Tabs defaultValue="requests" className="space-y-4">
        <TabsList className="bg-zinc-900 border border-zinc-800 flex-wrap h-auto p-1">
          <TabsTrigger value="requests" className="cursor-pointer">
            Network &amp; Trackers ({requests.length})
          </TabsTrigger>
          <TabsTrigger value="graph" className="cursor-pointer">
            <GitBranch className="mr-1.5 h-3.5 w-3.5" />
            Initiator Graph
          </TabsTrigger>
          <TabsTrigger value="storage" className="cursor-pointer">
            <Cookie className="mr-1.5 h-3.5 w-3.5" />
            Cookies &amp; Storage ({allCookies.length + allStorage.length})
          </TabsTrigger>
          <TabsTrigger value="fingerprinting" className="cursor-pointer">
            <Fingerprint className="mr-1.5 h-3.5 w-3.5" />
            Fingerprinting &amp; Dark Patterns
          </TabsTrigger>
          <TabsTrigger value="remediation" className="cursor-pointer">
            <Code2 className="mr-1.5 h-3.5 w-3.5" />
            Remediation &amp; Legal ({ai?.remediationPlan.length || 0})
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Requests & Trackers */}
        <TabsContent value="requests" className="space-y-4">
          <Card className="border-zinc-800 bg-zinc-900/50">
            <CardContent className="p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["all", `All (${requests.length})`],
                      ["pre_violations", `Pre-Consent Violations (${scan.preConsentCount})`],
                      ["cname", `CNAME Cloaked (${scan.cnameCloakedCount})`],
                      ["disguised", `Disguised 1st-Party (${scan.disguisedFirstPartyCount})`],
                      ["fourth_party", `4th-Party Piggyback (${scan.fourthPartyCount})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`rounded-lg border px-3 py-1.5 text-xs transition cursor-pointer ${
                        filter === key
                          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200 font-medium"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter domain, vendor, URL..."
                    className="h-9 border-zinc-800 bg-zinc-950 pl-8 text-xs"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 overflow-hidden">
                <Table>
                  <TableHeader className="bg-zinc-950/90">
                    <TableRow className="border-zinc-800 hover:bg-transparent">
                      <TableHead className="text-xs text-zinc-400">Phase</TableHead>
                      <TableHead className="text-xs text-zinc-400">Endpoint / Vendor</TableHead>
                      <TableHead className="text-xs text-zinc-400">Category</TableHead>
                      <TableHead className="text-xs text-zinc-400">Evasion / Chain</TableHead>
                      <TableHead className="text-xs text-zinc-400">Signals Leaked</TableHead>
                      <TableHead className="text-xs text-zinc-400 text-right">Inspect</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRequests.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={6}
                          className="py-10 text-center text-xs text-zinc-500"
                        >
                          No network requests match the selected filter.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredRequests.slice(0, 80).map((req) => (
                        <TableRow
                          key={req.id}
                          onClick={() => setSelectedRequest(req)}
                          className="border-zinc-800/80 hover:bg-zinc-800/40 cursor-pointer"
                        >
                          <TableCell className="text-xs font-mono">
                            <Badge
                              variant="outline"
                              className={
                                req.isPreConsentViolation
                                  ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                                  : req.phase === "post_reject" && req.isTracker
                                    ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                                    : "border-zinc-700 text-zinc-400"
                              }
                            >
                              {req.phase}
                            </Badge>
                          </TableCell>
                          <TableCell className="max-w-[260px]">
                            <div className="font-mono text-xs text-zinc-100 truncate">
                              {req.domain}
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate">
                              {req.vendorName || req.url}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className="border-zinc-700 bg-zinc-950 text-[11px] text-zinc-300"
                            >
                              {req.category}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-[11px] space-x-1">
                            {req.isCnameCloaked && (
                              <Badge className="bg-purple-500/15 text-purple-300 border border-purple-500/30 text-[10px]">
                                CNAME
                              </Badge>
                            )}
                            {req.isDisguisedFirstParty && (
                              <Badge className="bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[10px]">
                                1P Proxy
                              </Badge>
                            )}
                            {req.isFourthParty && (
                              <Badge className="bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px]">
                                4th-Party
                              </Badge>
                            )}
                            {!req.isCnameCloaked &&
                              !req.isDisguisedFirstParty &&
                              !req.isFourthParty && (
                                <span className="text-zinc-500 font-mono">
                                  depth {req.initiatorDepth}
                                </span>
                              )}
                          </TableCell>
                          <TableCell className="max-w-[220px]">
                            <div className="flex flex-wrap gap-1">
                              {req.leakedSignalsJson.slice(0, 2).map((sig) => (
                                <span
                                  key={sig}
                                  className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300 font-mono"
                                >
                                  {sig}
                                </span>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-emerald-400"
                            >
                              Payload
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Interactive Initiator Graph */}
        <TabsContent value="graph">
          <Card className="border-zinc-800 bg-zinc-900/50">
            <CardHeader>
              <CardTitle className="text-base text-zinc-100 flex items-center gap-2">
                <Layers className="h-4 w-4 text-emerald-400" />
                Fourth-Party Piggyback &amp; CNAME Resolution Graph
              </CardTitle>
            </CardHeader>
            <CardContent>
              <InitiatorChainGraph
                siteDomain={scan.domain}
                requests={requests}
                onSelectRequest={setSelectedRequest}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Cookies & Storage */}
        <TabsContent value="storage" className="grid gap-4 lg:grid-cols-2">
          <Card className="border-zinc-800 bg-zinc-900/50">
            <CardHeader>
              <CardTitle className="text-base text-zinc-100">
                Cookies Written ({allCookies.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {allCookies.length === 0 ? (
                <p className="text-xs text-zinc-500 py-6 text-center">
                  No cookies observed across scanned phases.
                </p>
              ) : (
                allCookies.map((c, idx) => (
                  <div
                    key={`${c.name}-${c.phase}-${idx}`}
                    className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-zinc-100">
                          {c.name}
                        </span>
                        <Badge
                          variant="outline"
                          className={
                            c.phase === "pre_consent" && c.isTrackingCookie
                              ? "border-rose-500/40 bg-rose-500/10 text-rose-300 text-[10px]"
                              : "border-zinc-700 text-zinc-400 text-[10px]"
                          }
                        >
                          {c.phase}
                        </Badge>
                        {c.isTrackingCookie && (
                          <Badge className="bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[10px]">
                            Tracking ID
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400">{c.purposeHint}</p>
                      <p className="font-mono text-[11px] text-zinc-500 truncate">
                        {c.domain} · {c.redactedPreview}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border-zinc-800 bg-zinc-900/50">
            <CardHeader>
              <CardTitle className="text-base text-zinc-100">
                localStorage / sessionStorage Writes ({allStorage.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {allStorage.length === 0 ? (
                <p className="text-xs text-zinc-500 py-6 text-center">
                  No localStorage or sessionStorage tracking keys detected.
                </p>
              ) : (
                allStorage.map((s, idx) => (
                  <div
                    key={`${s.storageType}-${s.key}-${idx}`}
                    className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-zinc-100">
                          {s.key}
                        </span>
                        <Badge variant="outline" className="border-zinc-700 text-[10px]">
                          {s.storageType}
                        </Badge>
                        {s.looksLikeIdentifier && (
                          <Badge className="bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px]">
                            Persistent ID
                          </Badge>
                        )}
                      </div>
                      <p className="font-mono text-[11px] text-zinc-400">
                        {s.phase} · shape: {s.valueShape}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: Fingerprinting & Dark Patterns */}
        <TabsContent value="fingerprinting" className="grid gap-4 lg:grid-cols-2">
          <Card className="border-zinc-800 bg-zinc-900/50">
            <CardHeader>
              <CardTitle className="text-base text-zinc-100 flex items-center gap-2">
                <Fingerprint className="h-4 w-4 text-orange-400" />
                Browser Fingerprinting API Calls ({scan.fingerprintsJson.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {scan.fingerprintsJson.length === 0 ? (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-6 text-center text-xs text-zinc-400">
                  <CheckCircle2 className="mx-auto mb-2 h-5 w-5 text-emerald-400" />
                  No Canvas, WebGL, AudioContext, or Font enumeration fingerprinting observed.
                </div>
              ) : (
                scan.fingerprintsJson.map((fp, idx) => (
                  <div
                    key={`${fp.method}-${idx}`}
                    className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-orange-300">
                        {fp.method}
                      </span>
                      <Badge variant="outline" className="border-zinc-700 text-[10px]">
                        {fp.api} · {fp.count}x ({fp.phase})
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-400">{fp.detail}</p>
                    <p className="font-mono text-[11px] text-zinc-500 truncate">
                      Caller: {fp.callerScript}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border-zinc-800 bg-zinc-900/50">
            <CardHeader>
              <CardTitle className="text-base text-zinc-100 flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-amber-400" />
                Cookie Banner &amp; Dark Pattern Audit
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                  <span className="text-zinc-400">CMP / Banner</span>
                  <p className="mt-1 font-medium text-zinc-100">
                    {dark?.bannerDetected ? dark.cmpVendor || "Detected" : "None Detected"}
                  </p>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                  <span className="text-zinc-400">Accept vs Reject Size</span>
                  <p className="mt-1 font-mono font-medium text-zinc-100">
                    {dark?.visualAsymmetryRatio
                      ? `${dark.visualAsymmetryRatio}x ratio`
                      : dark?.hasRejectAll === false && dark?.hasAcceptAll
                        ? "Reject missing"
                        : "Balanced / N/A"}
                  </p>
                </div>
              </div>

              {dark?.flags && dark.flags.length > 0 ? (
                <div className="space-y-2">
                  {dark.flags.map((flag, idx) => (
                    <div
                      key={`${flag.code}-${idx}`}
                      className="rounded-lg border border-rose-500/30 bg-rose-950/20 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-rose-200">
                          {flag.title}
                        </span>
                        <Badge className="bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px]">
                          {flag.severity}
                        </Badge>
                      </div>
                      <p className="text-xs text-zinc-300">{flag.description}</p>
                      <p className="font-mono text-[11px] text-zinc-400">
                        {flag.evidence}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-6 text-center text-xs text-zinc-400">
                  <ShieldCheck className="mx-auto mb-2 h-5 w-5 text-emerald-400" />
                  No manipulative cookie banner dark patterns flagged.
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 5: Remediation & Legal */}
        <TabsContent value="remediation" className="space-y-4">
          {ai?.gdprAndCcpaRisks && ai.gdprAndCcpaRisks.length > 0 && (
            <div className="grid gap-3 md:grid-cols-3">
              {ai.gdprAndCcpaRisks.map((risk, idx) => (
                <Card key={idx} className="border-zinc-800 bg-zinc-900/60">
                  <CardContent className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emerald-300">
                        {risk.regulation}
                      </span>
                      <Badge
                        variant="outline"
                        className="border-rose-500/40 text-rose-300 text-[10px]"
                      >
                        {risk.severity}
                      </Badge>
                    </div>
                    <p className="font-mono text-[11px] text-zinc-400">
                      {risk.articleOrSection}
                    </p>
                    <p className="text-xs text-zinc-300 leading-relaxed">
                      {risk.finding}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <div className="space-y-3">
            {ai?.remediationPlan && ai.remediationPlan.length > 0 ? (
              ai.remediationPlan.map((step, idx) => (
                <Card key={idx} className="border-zinc-800 bg-zinc-900/60">
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-base text-zinc-100">
                        {idx + 1}. {step.title}
                      </CardTitle>
                      <Badge
                        variant="outline"
                        className="border-amber-500/40 bg-amber-500/10 text-amber-300 uppercase text-[10px]"
                      >
                        {step.severity}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs text-zinc-400">
                      Offending script/tag: {step.offendingScriptOrTag}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-xs text-zinc-300">{step.whyItMatters}</p>
                    <p className="text-xs text-emerald-300 font-medium">
                      Fix: {step.fixSummary}
                    </p>
                    <div className="relative rounded-xl border border-zinc-800 bg-zinc-950 p-3.5">
                      <button
                        type="button"
                        onClick={() => void handleCopySnippet(step.codeSnippet, idx)}
                        className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                      >
                        {copiedSnippetIdx === idx ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy Fix
                          </>
                        )}
                      </button>
                      <pre className="overflow-x-auto pr-20 font-mono text-xs text-zinc-200 leading-relaxed">
                        <code>{step.codeSnippet}</code>
                      </pre>
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card className="border-zinc-800 bg-zinc-900/50">
                <CardContent className="p-8 text-center text-sm text-zinc-400">
                  <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-emerald-400" />
                  Zero pre-consent violations found — no code remediation required.
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Slide-over Payload & Initiator Inspector Drawer */}
      <Sheet
        open={Boolean(selectedRequest)}
        onOpenChange={(open) => {
          if (!open) setSelectedRequest(null);
        }}
      >
        <SheetContent className="w-full sm:max-w-lg border-zinc-800 bg-zinc-950 text-zinc-100 overflow-y-auto">
          {selectedRequest && (
            <>
              <SheetHeader>
                <SheetTitle className="font-mono text-sm text-emerald-400">
                  {selectedRequest.domain}
                </SheetTitle>
                <SheetDescription className="text-xs text-zinc-400 break-all">
                  {selectedRequest.url}
                </SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-5 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-2.5">
                    <span className="text-zinc-400">Vendor / Match</span>
                    <p className="mt-0.5 font-medium text-zinc-100">
                      {selectedRequest.vendorName || "Unlisted endpoint"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-2.5">
                    <span className="text-zinc-400">Phase &amp; Method</span>
                    <p className="mt-0.5 font-mono text-zinc-100">
                      {selectedRequest.phase} · {selectedRequest.method} (
                      {selectedRequest.statusCode ?? "pending"})
                    </p>
                  </div>
                </div>

                {selectedRequest.isCnameCloaked && (
                  <div className="rounded-lg border border-purple-500/40 bg-purple-950/25 p-3 space-y-1">
                    <div className="font-semibold text-purple-300">
                      CNAME Cloaking Chain Detected
                    </div>
                    <p className="font-mono text-purple-200">
                      {selectedRequest.domain} →{" "}
                      {selectedRequest.cnameChainJson.join(" → ")}
                    </p>
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="text-zinc-400 font-medium">
                    Initiator Provenance Stack
                  </span>
                  <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 p-3 font-mono space-y-1">
                    {selectedRequest.initiatorChainJson.map((hop, idx) => (
                      <div key={idx} className="text-zinc-300">
                        {"  ".repeat(idx)}
                        {idx > 0 ? "↳ " : ""}
                        {hop}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-zinc-400 font-medium">
                    Redacted Structural Payload Shape (PII Stripped Locally)
                  </span>
                  <pre className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-3 overflow-x-auto font-mono text-[11px] text-zinc-200">
                    {JSON.stringify(
                      selectedRequest.payloadShapeJson ?? {
                        note: "No query parameters or POST body captured.",
                      },
                      null,
                      2,
                    )}
                  </pre>
                </div>

                {selectedRequest.aiClassificationJson && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3 space-y-1">
                    <div className="font-semibold text-emerald-300">
                      AI Purpose &amp; Leak Classification
                    </div>
                    <p className="text-zinc-200">
                      {selectedRequest.aiClassificationJson.plainEnglishPurpose}
                    </p>
                    <p className="text-zinc-400">
                      {selectedRequest.aiClassificationJson.leakedDataSummary}
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
