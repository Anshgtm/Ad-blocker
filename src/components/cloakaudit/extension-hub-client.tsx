"use client";

import { useMemo, useState } from "react";
import {
  Blocks,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Wrench,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ExtensionDnrTemplate } from "@/lib/extension/blocklist";

export interface UnbreakRuleItem {
  id: string;
  sitePattern: string;
  pathPattern: string;
  allowedDomain: string;
  reason: string;
  createdByAi: boolean;
  active: boolean;
  createdAt: string | Date;
}

export function ExtensionHubClient({
  initialRules,
  blockTemplates,
  cosmeticSelectorsCount,
}: {
  initialRules: UnbreakRuleItem[];
  blockTemplates: ExtensionDnrTemplate[];
  cosmeticSelectorsCount: number;
}) {
  const [rules, setRules] = useState<UnbreakRuleItem[]>(initialRules);
  const [filterText, setFilterText] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // AI Surgical Unbreaker form state
  const [brokenSiteUrl, setBrokenSiteUrl] = useState(
    "https://shop.example.com/checkout/payment",
  );
  const [blockedDomainsCsv, setBlockedDomainsCsv] = useState(
    "doubleclick.net, connect.facebook.net, js.stripe.com, analytics.tiktok.com",
  );
  const [errorHint, setErrorHint] = useState(
    "ReferenceError: Stripe is not defined on /checkout/payment",
  );
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [unbreakResult, setUnbreakResult] = useState<{
    recommendedDomain: string;
    pathPattern: string;
    reason: string;
    aiMode: string;
    dnrRule: unknown;
  } | null>(null);

  // Manual rule form state
  const [manualSite, setManualSite] = useState("");
  const [manualPath, setManualPath] = useState("/*");
  const [manualDomain, setManualDomain] = useState("");
  const [manualReason, setManualReason] = useState("");
  const [isAddingRule, setIsAddingRule] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const filteredTemplates = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return blockTemplates.filter((t) => {
      if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
      if (q) {
        return (
          t.domain.toLowerCase().includes(q) ||
          t.vendor.toLowerCase().includes(q) ||
          t.plainEnglishSummary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [blockTemplates, filterText, categoryFilter]);

  async function handleRunAiUnbreak(e: React.FormEvent) {
    e.preventDefault();
    setStatusError(null);
    setIsDiagnosing(true);
    try {
      const domains = blockedDomainsCsv
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/extension/unbreak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteUrl: brokenSiteUrl,
          blockedDomains: domains,
          consoleErrors: errorHint ? [errorHint] : [],
          failedRequests: domains.map((d) => `https://${d}/`),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusError(data.error || "Failed to diagnose site breakage");
        return;
      }
      if (data.rule) {
        setRules((prev) => [data.rule, ...prev]);
      }
      setUnbreakResult({
        recommendedDomain: data.recommendation.recommendedDomain,
        pathPattern: data.recommendation.pathPattern,
        reason: data.recommendation.reason,
        aiMode: data.aiMode,
        dnrRule: data.dnrRule,
      });
    } catch {
      setStatusError("Network error while calling /api/extension/unbreak");
    } finally {
      setIsDiagnosing(false);
    }
  }

  async function handleAddManualRule(e: React.FormEvent) {
    e.preventDefault();
    if (!manualSite.trim() || !manualDomain.trim()) return;
    setStatusError(null);
    setIsAddingRule(true);
    try {
      const res = await fetch("/api/extension/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sitePattern: manualSite.trim(),
          pathPattern: manualPath.trim() || "/*",
          allowedDomain: manualDomain.trim(),
          reason: manualReason.trim() || "User-approved functional dependency",
          createdByAi: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusError(data.error || "Failed to add rule");
        return;
      }
      if (data.rule) {
        setRules((prev) => [data.rule, ...prev]);
        setManualSite("");
        setManualDomain("");
        setManualReason("");
      }
    } catch {
      setStatusError("Network error adding rule");
    } finally {
      setIsAddingRule(false);
    }
  }

  async function handleToggleRule(id: string, nextActive: boolean) {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, active: nextActive } : r)),
    );
    await fetch(`/api/extension/rules/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: nextActive }),
    });
  }

  async function handleDeleteRule(id: string) {
    setRules((prev) => prev.filter((r) => r.id !== id));
    await fetch(`/api/extension/rules/${id}`, { method: "DELETE" });
  }

  return (
    <div className="space-y-8">
      {/* Install & Architecture Banner */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7 border-emerald-500/30 bg-gradient-to-br from-zinc-900/90 to-emerald-950/20">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <Badge className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Manifest V3 · Chrome &amp; Edge
              </Badge>
              <span className="font-mono text-xs text-zinc-400">
                Zero-CPU declarativeNetRequest
              </span>
            </div>
            <CardTitle className="mt-2 text-2xl text-zinc-50 flex items-center gap-2.5">
              <Blocks className="h-6 w-6 text-emerald-400" />
              CloakAudit Browser Ad, Popup &amp; Tracker Shield
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-zinc-300 leading-relaxed">
              Blocks ad networks, popunder scripts, YouTube/video ad slots, CNAME-cloaked trackers,
              and Canvas/WebGL fingerprinting at the native browser network layer — preventing CPU
              slowdowns and popup windows without freezing page scrolling.
            </p>
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                <div className="font-mono text-lg font-bold text-emerald-400">
                  {blockTemplates.length}
                </div>
                <div className="text-zinc-400">Ad, Popup &amp; Tracker Domains Blocked</div>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                <div className="font-mono text-lg font-bold text-cyan-400">
                  {cosmeticSelectorsCount}
                </div>
                <div className="text-zinc-400">Cosmetic Ad &amp; Overlay Shields</div>
              </div>
              <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                <div className="font-mono text-lg font-bold text-amber-400">
                  {rules.filter((r) => r.active).length}
                </div>
                <div className="text-zinc-400">Path-Scoped Unbreak Rules</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="/api/extension/download"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-500 px-5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
              >
                <Download className="h-4 w-4" />
                Download Chrome / Edge Extension (.zip)
              </a>
              <span className="text-xs text-zinc-400 font-mono">
                or load unpacked from <code className="text-zinc-200">extension/dist/</code>
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 border-zinc-800 bg-zinc-900/60">
          <CardHeader>
            <CardTitle className="text-base text-zinc-100 flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-400" />
              3-Step Browser Install &amp; Sync
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-zinc-300">
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 space-y-1">
              <div className="font-semibold text-zinc-100">
                1. Download or locate extension folder
              </div>
              <p className="text-zinc-400">
                Click <strong>Download (.zip)</strong> and unzip it, or point Chrome directly to{" "}
                <code className="text-emerald-300">project-2/extension/dist</code>.
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 space-y-1">
              <div className="font-semibold text-zinc-100">
                2. Load Unpacked in Chrome or Edge
              </div>
              <p className="text-zinc-400">
                Open <code className="text-zinc-200">chrome://extensions</code> (or{" "}
                <code className="text-zinc-200">edge://extensions</code>), enable{" "}
                <strong>Developer mode</strong>, click <strong>Load unpacked</strong>.
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 space-y-1">
              <div className="font-semibold text-zinc-100">
                3. Live Sync &amp; AI Surgical Unbreaker
              </div>
              <p className="text-zinc-400">
                The extension blocks ads/popups automatically, auto-clicks &quot;Reject All&quot; on
                cookie banners, and syncs surgical allow rules below whenever you click{" "}
                <strong>Fix Broken Site</strong>.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {statusError && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-xs text-rose-200">
          {statusError}
        </div>
      )}

      {/* AI Surgical Unbreaker & Synced Path-Scoped Rules */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 border-zinc-800 bg-zinc-900/60">
          <CardHeader>
            <CardTitle className="text-base text-zinc-100 flex items-center gap-2">
              <Wrench className="h-4 w-4 text-cyan-400" />
              AI Surgical &quot;Fix Broken Site&quot; Simulator
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-zinc-400">
              When blocking breaks checkout, login, or video playback, CloakAudit pinpoints the
              single functional SDK and creates a path-scoped allow rule while keeping all ads and
              trackers blocked.
            </p>
            <form onSubmit={handleRunAiUnbreak} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-zinc-300 font-medium">Broken Page URL</label>
                <Input
                  value={brokenSiteUrl}
                  onChange={(e) => setBrokenSiteUrl(e.target.value)}
                  className="h-9 border-zinc-700 bg-zinc-950 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-zinc-300 font-medium">
                  Blocked Domains (comma-separated)
                </label>
                <Input
                  value={blockedDomainsCsv}
                  onChange={(e) => setBlockedDomainsCsv(e.target.value)}
                  className="h-9 border-zinc-700 bg-zinc-950 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-zinc-300 font-medium">Console / Network Error</label>
                <Input
                  value={errorHint}
                  onChange={(e) => setErrorHint(e.target.value)}
                  className="h-9 border-zinc-700 bg-zinc-950 text-xs font-mono"
                />
              </div>
              <Button
                type="submit"
                disabled={isDiagnosing}
                className="w-full bg-cyan-500 text-zinc-950 hover:bg-cyan-400 font-medium cursor-pointer"
              >
                {isDiagnosing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Diagnosing Dependency...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Diagnose &amp; Create Surgical Unbreak Rule
                  </>
                )}
              </Button>
            </form>

            {unbreakResult && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" />
                    Allow {unbreakResult.recommendedDomain} on {unbreakResult.pathPattern}
                  </span>
                  <Badge variant="outline" className="border-emerald-500/40 text-[10px]">
                    {unbreakResult.aiMode}
                  </Badge>
                </div>
                <p className="text-zinc-300">{unbreakResult.reason}</p>
                <pre className="rounded-lg bg-zinc-950 p-2.5 overflow-x-auto font-mono text-[10px] text-zinc-300">
                  {JSON.stringify(unbreakResult.dnrRule, null, 2)}
                </pre>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 border-zinc-800 bg-zinc-900/60">
          <CardHeader>
            <CardTitle className="text-base text-zinc-100 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-emerald-400" />
                Synced Path-Scoped Unbreak Rules ({rules.length})
              </span>
              <span className="text-xs font-normal text-zinc-400">
                Auto-synced to extension via /api/extension/rules
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={handleAddManualRule}
              className="grid gap-2 sm:grid-cols-4 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3"
            >
              <Input
                value={manualSite}
                onChange={(e) => setManualSite(e.target.value)}
                placeholder="Site (shop.com)"
                className="h-8 border-zinc-800 bg-zinc-950 text-xs font-mono"
              />
              <Input
                value={manualPath}
                onChange={(e) => setManualPath(e.target.value)}
                placeholder="/checkout/*"
                className="h-8 border-zinc-800 bg-zinc-950 text-xs font-mono"
              />
              <Input
                value={manualDomain}
                onChange={(e) => setManualDomain(e.target.value)}
                placeholder="Allow (js.stripe.com)"
                className="h-8 border-zinc-800 bg-zinc-950 text-xs font-mono"
              />
              <Button
                type="submit"
                size="sm"
                disabled={isAddingRule}
                className="h-8 bg-zinc-800 text-zinc-100 hover:bg-zinc-700 cursor-pointer"
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Add Rule
              </Button>
            </form>

            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {rules.length === 0 ? (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-8 text-center text-xs text-zinc-500">
                  No path-scoped unbreak rules created yet. Run the AI simulator on the left or click
                  &quot;Site Broken&quot; inside the Chrome extension.
                </div>
              ) : (
                rules.map((rule) => (
                  <div
                    key={rule.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-emerald-300">
                          {rule.allowedDomain}
                        </span>
                        <span className="text-xs text-zinc-500">on</span>
                        <span className="font-mono text-xs text-zinc-200">
                          {rule.sitePattern}
                          {rule.pathPattern}
                        </span>
                        {rule.createdByAi && (
                          <Badge className="bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[10px]">
                            AI Surgical
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-zinc-400">{rule.reason}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Switch
                        checked={rule.active}
                        onCheckedChange={(checked) =>
                          void handleToggleRule(rule.id, checked)
                        }
                      />
                      <button
                        type="button"
                        onClick={() => void handleDeleteRule(rule.id)}
                        className="rounded p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 cursor-pointer"
                        aria-label="Delete rule"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Built-in Network Ruleset Inspector */}
      <Card className="border-zinc-800 bg-zinc-900/50">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base text-zinc-100">
              Native Ad, Popup &amp; Tracker Blocklist ({filteredTemplates.length})
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1 text-xs">
                {(
                  [
                    ["all", "All"],
                    ["ad_popup", "Popups & Popunders"],
                    ["advertising", "Ad Networks"],
                    ["social_pixel", "Social Pixels"],
                    ["session_replay", "Session Replay"],
                    ["fingerprinting", "Fingerprinting"],
                    ["cname_target", "CNAME Brokers"],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCategoryFilter(key)}
                    className={`rounded-md border px-2.5 py-1 transition cursor-pointer ${
                      categoryFilter === key
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="relative w-56">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <Input
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Search domain or vendor..."
                  className="h-8 border-zinc-800 bg-zinc-950 pl-8 text-xs"
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-zinc-800 overflow-hidden max-h-[340px] overflow-y-auto">
            <Table>
              <TableHeader className="bg-zinc-950">
                <TableRow className="border-zinc-800">
                  <TableHead className="text-xs text-zinc-400">Domain</TableHead>
                  <TableHead className="text-xs text-zinc-400">Vendor</TableHead>
                  <TableHead className="text-xs text-zinc-400">Category</TableHead>
                  <TableHead className="text-xs text-zinc-400">Plain-English Impact</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTemplates.map((t) => (
                  <TableRow key={t.id} className="border-zinc-800/70">
                    <TableCell className="font-mono text-xs text-zinc-100">
                      {t.domain}
                    </TableCell>
                    <TableCell className="text-xs text-zinc-300">{t.vendor}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="border-zinc-700 text-[10px] text-zinc-300"
                      >
                        {t.category}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-zinc-400">
                      {t.plainEnglishSummary}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
