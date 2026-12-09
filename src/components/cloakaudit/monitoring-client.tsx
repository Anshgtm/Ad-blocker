"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Plus,
  Radar,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ScanDiffSummary } from "@/lib/scanner/diff";

export interface MonitoredSiteEntry {
  site: {
    id: string;
    domain: string;
    url: string;
    scheduleFrequency: string;
    alertEmail: string | null;
    lastScanId: string | null;
  };
  latestScan: {
    id: string;
    riskScore: number;
    preConsentCount: number;
    cnameCloakedCount: number;
    createdAt: string | Date;
  } | null;
  previousScan: {
    id: string;
    riskScore: number;
    preConsentCount: number;
  } | null;
  diff: ScanDiffSummary | null;
}

export function MonitoringClient({
  initialSites,
}: {
  initialSites: MonitoredSiteEntry[];
}) {
  const [sites, setSites] = useState<MonitoredSiteEntry[]>(initialSites);
  const [url, setUrl] = useState("");
  const [frequency, setFrequency] = useState<"manual" | "daily" | "weekly">(
    "weekly",
  );
  const [alertEmail, setAlertEmail] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refreshSites() {
    const res = await fetch("/api/sites");
    if (res.ok) {
      const data = await res.json();
      setSites(data.sites || []);
    }
  }

  async function handleAddSite(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim()) return;
    setError(null);
    setIsAdding(true);
    try {
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          scheduleFrequency: frequency,
          alertEmail: alertEmail.trim(),
          runInitialScan: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add monitored domain");
        return;
      }
      setUrl("");
      setAlertEmail("");
      await refreshSites();
    } catch {
      setError("Network error adding site");
    } finally {
      setIsAdding(false);
    }
  }

  async function handleRescan(siteId: string) {
    setError(null);
    setScanningId(siteId);
    try {
      const res = await fetch(`/api/sites/${siteId}`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Re-scan failed");
      }
      await refreshSites();
    } finally {
      setScanningId(null);
    }
  }

  async function handleDelete(siteId: string) {
    setSites((prev) => prev.filter((s) => s.site.id !== siteId));
    await fetch(`/api/sites/${siteId}`, { method: "DELETE" });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-50 flex items-center gap-2">
            <Radar className="h-6 w-6 text-purple-400" />
            Scheduled Monitoring &amp; Scan-to-Scan Diffs
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Track client domains across deployments and catch newly introduced pixels or
            pre-consent regressions automatically.
          </p>
        </div>
      </div>

      <Card className="border-zinc-800 bg-zinc-900/60">
        <CardHeader>
          <CardTitle className="text-sm font-medium text-zinc-200">
            Add Domain to Continuous Compliance Monitoring
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddSite} className="grid gap-3 md:grid-cols-12">
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://client-site.com"
              disabled={isAdding}
              className="md:col-span-5 h-10 border-zinc-700 bg-zinc-950 text-sm"
            />
            <Select
              value={frequency}
              onValueChange={(v) => setFrequency(v as "manual" | "daily" | "weekly")}
            >
              <SelectTrigger className="md:col-span-2 h-10 border-zinc-700 bg-zinc-950 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily Scan</SelectItem>
                <SelectItem value="weekly">Weekly Scan</SelectItem>
                <SelectItem value="manual">Manual Only</SelectItem>
              </SelectContent>
            </Select>
            <Input
              value={alertEmail}
              onChange={(e) => setAlertEmail(e.target.value)}
              placeholder="Alert email (optional)"
              disabled={isAdding}
              className="md:col-span-3 h-10 border-zinc-700 bg-zinc-950 text-xs"
            />
            <Button
              type="submit"
              disabled={isAdding}
              className="md:col-span-2 h-10 bg-purple-500 text-zinc-950 hover:bg-purple-400 font-medium cursor-pointer"
            >
              {isAdding ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  Scanning...
                </>
              ) : (
                <>
                  <Plus className="mr-1.5 h-4 w-4" />
                  Monitor Site
                </>
              )}
            </Button>
          </form>
          {error && (
            <p className="mt-3 text-xs text-rose-300">{error}</p>
          )}
        </CardContent>
      </Card>

      <div className="space-y-4">
        {sites.length === 0 ? (
          <Card className="border-zinc-800 bg-zinc-900/40">
            <CardContent className="p-10 text-center text-sm text-zinc-400">
              No monitored domains yet. Add a public URL above to run an initial baseline scan and
              track scan-to-scan diffs after deploys.
            </CardContent>
          </Card>
        ) : (
          sites.map(({ site, latestScan, diff }) => (
            <Card key={site.id} className="border-zinc-800 bg-zinc-900/60">
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-base font-semibold text-zinc-100">
                        {site.domain}
                      </span>
                      <Badge variant="outline" className="border-zinc-700 text-xs text-zinc-300">
                        {site.scheduleFrequency}
                      </Badge>
                      {latestScan && (
                        <Badge
                          variant="outline"
                          className={
                            latestScan.riskScore <= 15
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                              : latestScan.riskScore <= 59
                                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                                : "border-rose-500/40 bg-rose-500/10 text-rose-300"
                          }
                        >
                          Risk {latestScan.riskScore}/100 · {latestScan.preConsentCount} pre-consent
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400">{site.url}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {latestScan && (
                      <Link
                        href={`/scans/${latestScan.id}`}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-zinc-700 bg-zinc-950 px-3 text-xs text-zinc-200 hover:bg-zinc-800"
                      >
                        Latest Report
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={scanningId === site.id}
                      onClick={() => void handleRescan(site.id)}
                      className="h-8 border-zinc-700 bg-zinc-950 text-xs cursor-pointer"
                    >
                      {scanningId === site.id ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      Re-Scan &amp; Diff
                    </Button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(site.id)}
                      className="rounded p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400 cursor-pointer"
                      aria-label="Remove monitored site"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {diff ? (
                  <div
                    className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                      diff.regressionDetected
                        ? "border-rose-500/30 bg-rose-950/20"
                        : "border-emerald-500/30 bg-emerald-950/20"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold flex items-center gap-1.5">
                        {diff.regressionDetected ? (
                          <>
                            <AlertTriangle className="h-4 w-4 text-rose-400" />
                            <span className="text-rose-200">
                              Deployment Diff: Regression Detected
                            </span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                            <span className="text-emerald-200">
                              Deployment Diff: Clean / Improved
                            </span>
                          </>
                        )}
                      </span>
                      <span className="font-mono text-zinc-300">
                        Risk Delta: {diff.riskScoreDelta >= 0 ? `+${diff.riskScoreDelta}` : diff.riskScoreDelta} · Pre-Consent Delta:{" "}
                        {diff.preConsentDelta >= 0 ? `+${diff.preConsentDelta}` : diff.preConsentDelta}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px] font-mono">
                      <span className="text-rose-300">
                        + Added ({diff.addedTrackerDomains.length}):{" "}
                        {diff.addedTrackerDomains.join(", ") || "none"}
                      </span>
                      <span className="text-emerald-300">
                        - Removed ({diff.removedTrackerDomains.length}):{" "}
                        {diff.removedTrackerDomains.join(", ") || "none"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500">
                    Run a second scan (click <strong>Re-Scan &amp; Diff</strong>) to compare tracker
                    changes between deploys.
                  </p>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
