"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  FlaskConical,
  Globe,
  Loader2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const SCAN_STAGES = [
  "Validating URL & SSRF DNS safety...",
  "Launching clean isolated Chromium session...",
  "Recording pre-consent requests, cookies & fingerprints...",
  "Resolving DNS CNAME chains & initiator stacks...",
  "Testing Reject All vs Accept All consent behavior...",
  "Redacting PII & synthesizing compliance report...",
];

export function AuditLauncher() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [scanProfile, setScanProfile] = useState<"full" | "quick">("full");
  const [isScanning, setIsScanning] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isScanning) return;
    const timer = setInterval(() => {
      setStageIndex((prev) =>
        prev < SCAN_STAGES.length - 1 ? prev + 1 : prev,
      );
    }, 2200);
    return () => clearInterval(timer);
  }, [isScanning]);

  async function runAudit(targetUrl: string) {
    const trimmed = targetUrl.trim();
    if (!trimmed) {
      setError("Enter a website URL (e.g., https://example.com) or launch the Compliance Lab.");
      return;
    }

    setError(null);
    setStageIndex(0);
    setIsScanning(true);

    try {
      const response = await fetch("/api/scans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: trimmed,
          scanProfile,
        }),
      });

      const payload = (await response.json()) as {
        scanId?: string;
        error?: string;
      };

      if (!response.ok || !payload.scanId) {
        setError(payload.error || "Scan failed. Please verify the target URL.");
        setIsScanning(false);
        return;
      }

      router.push(`/scans/${payload.scanId}`);
    } catch {
      setError("Network error communicating with scanner API.");
      setIsScanning(false);
    }
  }

  function launchComplianceLab() {
    const demoUrl = `${window.location.origin}/demo-site`;
    setUrl(demoUrl);
    void runAudit(demoUrl);
  }

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:p-6 shadow-2xl shadow-emerald-950/20">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runAudit(url);
        }}
        className="space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <Input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              disabled={isScanning}
              aria-label="Target website URL"
              className="h-12 border-zinc-700 bg-zinc-950 pl-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:ring-emerald-500"
            />
          </div>
          <Button
            type="submit"
            disabled={isScanning}
            className="h-12 bg-emerald-500 px-6 font-medium text-zinc-950 hover:bg-emerald-400 cursor-pointer"
          >
            {isScanning ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Auditing...
              </>
            ) : (
              <>
                Run Pre-Consent Audit
                <ArrowRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-zinc-400">Quick Targets:</span>
            <button
              type="button"
              disabled={isScanning}
              onClick={launchComplianceLab}
              className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-300 transition hover:bg-amber-500/20 cursor-pointer"
            >
              <FlaskConical className="h-3 w-3" />
              Built-in Compliance Lab
            </button>
            <button
              type="button"
              disabled={isScanning}
              onClick={() => {
                setUrl("https://example.com");
                void runAudit("https://example.com");
              }}
              className="rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-zinc-300 transition hover:border-zinc-500 cursor-pointer"
            >
              example.com
            </button>
            <button
              type="button"
              disabled={isScanning}
              onClick={() => {
                setUrl("https://vercel.com");
                void runAudit("https://vercel.com");
              }}
              className="rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-zinc-300 transition hover:border-zinc-500 cursor-pointer"
            >
              vercel.com
            </button>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 p-1 text-xs">
            <button
              type="button"
              disabled={isScanning}
              onClick={() => setScanProfile("full")}
              className={`rounded-md px-2.5 py-1 transition cursor-pointer ${
                scanProfile === "full"
                  ? "bg-zinc-800 text-zinc-100 font-medium"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Full Pre + Post Consent
            </button>
            <button
              type="button"
              disabled={isScanning}
              onClick={() => setScanProfile("quick")}
              className={`rounded-md px-2.5 py-1 transition cursor-pointer ${
                scanProfile === "quick"
                  ? "bg-zinc-800 text-zinc-100 font-medium"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              Quick Pre-Consent
            </button>
          </div>
        </div>

        {isScanning && (
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 px-4 py-3 text-xs text-emerald-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-emerald-400 animate-pulse shrink-0" />
              <span className="font-mono">{SCAN_STAGES[stageIndex]}</span>
            </div>
            <Badge
              variant="outline"
              className="border-emerald-500/30 text-emerald-300 font-mono"
            >
              Step {stageIndex + 1}/{SCAN_STAGES.length}
            </Badge>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-3 text-xs text-rose-200 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>
    </div>
  );
}
