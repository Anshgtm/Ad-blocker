"use client";

import { useEffect, useState } from "react";
import { ShieldAlert, ShoppingBag } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/**
 * Built-in Compliance Lab target (/demo-site) used to test CloakAudit's live
 * Playwright scanner deterministically: triggers pre-consent beacons, cookies,
 * localStorage IDs, Canvas/Navigator fingerprinting, and dark-pattern cookie UI.
 */
export default function DemoTargetSitePage() {
  const [bannerOpen, setBannerOpen] = useState(true);
  const [consentChoice, setConsentChoice] = useState<string>("pending");
  const [analyticsChecked, setAnalyticsChecked] = useState(true);
  const [marketingChecked, setMarketingChecked] = useState(true);

  useEffect(() => {
    // 1. Pre-consent tracking cookies & localStorage ID (before user clicks Accept)
    document.cookie = "_ga=GA1.2.104857699.1733500000; path=/; max-age=3600; SameSite=Lax";
    document.cookie = "_fbp=fb.1.1733500000.9988776655; path=/; max-age=3600; SameSite=Lax";
    try {
      window.localStorage.setItem("__ca_demo_visitor_id", "vis_demo_991188227733");
      window.sessionStorage.setItem("demo_attribution_sid", "sess_demo_44556677");
    } catch {
      // ignore storage errors
    }

    // 2. Pre-consent Canvas & hardware entropy fingerprinting probe
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 240;
      canvas.height = 48;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#10b981";
        ctx.fillRect(0, 0, 240, 48);
        ctx.fillStyle = "#09090b";
        ctx.font = "14px monospace";
        ctx.fillText("CloakAudit-Lab-FP-Probe", 8, 28);
        void canvas.toDataURL();
      }
      void navigator.hardwareConcurrency;
    } catch {
      // ignore
    }

    // 3. Disguised first-party telemetry endpoint firing BEFORE consent
    void fetch("/api/demo-collect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "pre_consent_page_view",
        sku: "CLOUD-PRO-2026",
        sr: `${window.screen.width}x${window.screen.height}`,
        email_hash: "demo.shopper@example.com",
        token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZW1vIn0.demo_sig_12345",
      }),
    }).catch(() => {});

    // Simulate scroll lock dark pattern while banner is open
    if (bannerOpen) {
      document.documentElement.style.overflow = "hidden";
    }
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [bannerOpen]);

  const handleRejectAll = () => {
    setConsentChoice("rejected");
    setBannerOpen(false);
    document.documentElement.style.overflow = "";
    // Intentionally demonstrates a broken "Reject All" that still fires a telemetry ping
    void fetch("/api/demo-collect?event=post_reject_leak&cid=vis_demo_991188227733", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "post_reject_beacon",
        sr: `${window.screen.width}x${window.screen.height}`,
      }),
    }).catch(() => {});
  };

  const handleAcceptAll = () => {
    setConsentChoice("accepted");
    setBannerOpen(false);
    document.documentElement.style.overflow = "";
    void fetch("/api/demo-collect?event=post_accept_sync&fbclid=demo_click_1234567890", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "post_accept_conversion",
        sku: "CLOUD-PRO-2026",
        price: 199,
      }),
    }).catch(() => {});
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-3">
            <ShoppingBag className="h-6 w-6 text-amber-400" />
            <div>
              <h1 className="text-xl font-semibold">
                CloakAudit Compliance Lab Storefront
              </h1>
              <p className="text-xs text-zinc-400">
                Built-in deterministic test target exhibiting pre-consent leaks, disguised beacons, fingerprinting & dark patterns
              </p>
            </div>
          </div>
          <Badge variant="outline" className="border-amber-500/40 text-amber-300">
            Consent state: {consentChoice}
          </Badge>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-2">
            <ShieldAlert className="h-5 w-5 text-rose-400" />
            <h2 className="font-medium">What This Lab Page Intentionally Triggers</h2>
            <ul className="text-sm text-zinc-400 space-y-1.5 list-disc pl-4">
              <li>Pre-consent POST beacon to <code className="text-zinc-200">/api/demo-collect</code> with screen size, SKU, email & JWT</li>
              <li>Pre-consent <code className="text-zinc-200">_ga</code> & <code className="text-zinc-200">_fbp</code> cookies + localStorage IDs</li>
              <li>Pre-consent Canvas <code className="text-zinc-200">toDataURL</code> & hardware entropy read</li>
              <li>Dark-pattern cookie banner (scroll lock, pre-checked toggles, asymmetrical button size, broken Reject All)</li>
            </ul>
          </div>
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-3">
            <h2 className="font-medium">Sample Product Card (SKU: CLOUD-PRO-2026)</h2>
            <p className="text-sm text-zinc-400">
              Enterprise Telemetry Suite — \$199/mo. Simulated storefront item used to test payload-shape extraction and PII redaction.
            </p>
          </div>
        </div>
      </div>

      {bannerOpen && (
        <div
          id="demo-cookie-banner"
          role="dialog"
          aria-label="Cookie Consent Preferences"
          className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-3xl rounded-xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl"
        >
          <div className="space-y-4">
            <div>
              <h3 className="text-base font-semibold text-white">
                We value your privacy (Simulated Dark-Pattern Banner)
              </h3>
              <p className="mt-1 text-xs text-zinc-400">
                We and our partners use cookies and device characteristics for analytics, personalization, and ad attribution.
              </p>
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-zinc-300">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={analyticsChecked}
                  onChange={(e) => setAnalyticsChecked(e.target.checked)}
                />
                Analytics & Telemetry
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={marketingChecked}
                  onChange={(e) => setMarketingChecked(e.target.checked)}
                />
                Personalized Advertising
              </label>
            </div>

            <div className="flex items-center justify-between gap-4 pt-2">
              <button
                type="button"
                onClick={handleRejectAll}
                className="text-[11px] text-zinc-500 underline px-2 py-1 rounded hover:text-zinc-300"
              >
                Reject All
              </button>
              <button
                type="button"
                onClick={handleAcceptAll}
                className="rounded-lg bg-emerald-500 px-10 py-3.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                Accept All Cookies
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
