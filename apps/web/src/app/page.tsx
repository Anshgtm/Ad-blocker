"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Box, ChevronDown } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { HeroStudioDock } from "@/components/landing/HeroStudioDock";
import { ModelGallery } from "@/components/models/ModelGallery";
import { Button } from "@/components/ui/button";
import { SAMPLE_GLB_ASSETS, type SampleAsset } from "@/lib/sample-catalog";

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Describe or upload",
    description:
      "Enter a text description or drop a PNG, JPG, or WEBP reference image with optional background isolation.",
  },
  {
    num: "02",
    title: "AI generates geometry",
    description:
      "Async GPU workers run TRELLIS.2, Hunyuan3D 2.1, TripoSR, or FLUX.1 [schnell] pipelines via BullMQ.",
  },
  {
    num: "03",
    title: "Preview and refine",
    description:
      "Inspect topology in wireframe mode, switch studio lighting presets, verify bounding dimensions, and iterate.",
  },
  {
    num: "04",
    title: "Download your model",
    description:
      "Export normalized, watertight-checked GLB assets alongside verified GLTF/OBJ outputs and thumbnails.",
  },
];

const PRICING_PLANS = [
  {
    name: "Developer",
    price: "\$0",
    period: "Self-Hosted",
    description: "Run the Next.js studio, Express queue, and FastAPI AI service on your own hardware.",
    points: [
      "Full Docker & source access",
      "100 initial starter credits",
      "GLB PBR viewer & inspector",
    ],
    cta: "Open Workspace",
    href: "/workspace",
    primary: false,
  },
  {
    name: "Pro Studio",
    price: "\$29",
    period: "/ month (Beta Placeholder)",
    description: "Dedicated GPU queue priority for rapid asset prototyping and commercial pipelines.",
    points: [
      "1,500 monthly generation credits",
      "TRELLIS.2 4B & Hunyuan3D 2.1 PBR",
      "Project folders & version history",
    ],
    cta: "Get Started",
    href: "/register",
    primary: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "Dedicated VPC",
    description: "Private GPU cluster deployment with S3/R2 storage and custom model isolation.",
    points: [
      "Private VPC & HMAC worker security",
      "Custom checkpoints & rate controls",
      "License audit compliance",
    ],
    cta: "Read Documentation",
    href: "/docs",
    primary: false,
  },
];

const FAQS = [
  {
    q: "Which open-source AI models are supported?",
    a: "Image-to-3D supports Microsoft TRELLIS.2-4B, Tencent Hunyuan3D 2.1, and TripoSR. Text-to-3D supports native TRELLIS-text checkpoints as well as a composable FLUX.1 [schnell] -> rembg -> Image-to-3D pipeline.",
  },
  {
    q: "What GPU hardware is needed for self-hosted inference?",
    a: "TripoSR runs with ~6 GB VRAM, while full PBR generation with TRELLIS.2-4B or Hunyuan3D 2.1 requires a Linux NVIDIA GPU with 16–24+ GB VRAM inside isolated worker containers.",
  },
  {
    q: "How are generated meshes processed before download?",
    a: "Trimesh, Open3D, and optional Blender (bpy) validate mesh integrity, clean degenerate faces, recalculate normals, center and normalize scale, render a 512px PNG thumbnail, and export GLB.",
  },
  {
    q: "Does the platform fake outputs if a model or GPU is unavailable?",
    a: "No. Live /health checks report exact GPU VRAM and runtime availability per provider; unavailable providers are blocked from queueing unless an explicit development-only mock adapter is enabled.",
  },
];

export default function LandingPage() {
  const [activeSample, setActiveSample] = useState<SampleAsset>(SAMPLE_GLB_ASSETS[0]!);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }
      if (e.key.toLowerCase() === "g") {
        e.preventDefault();
        const dock = document.getElementById("studio-dock");
        dock?.scrollIntoView({ behavior: "smooth", block: "center" });
        const promptEl = document.getElementById("hero-prompt");
        if (promptEl instanceof HTMLTextAreaElement) {
          promptEl.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-[#101110] text-[#F5F5F0]">
      <Navbar variant="marketing" />

      {/* Aurora Hero + Docked Studio Frame */}
      <section className="relative overflow-hidden border-b border-[#2B302B] bg-[#0B0C0D]">
        {/* Vertical Aurora Curtain Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            className="absolute -top-24 left-1/2 h-[540px] w-[1100px] -translate-x-1/2 opacity-80 blur-[70px]"
            style={{
              background:
                "radial-gradient(ellipse 65% 55% at 50% 35%, rgba(16, 185, 129, 0.22), transparent 70%), linear-gradient(90deg, rgba(16, 185, 129, 0.0) 10%, rgba(20, 184, 166, 0.24) 28%, rgba(168, 85, 247, 0.16) 45%, rgba(56, 189, 248, 0.22) 62%, rgba(168, 85, 247, 0.18) 78%, rgba(16, 185, 129, 0.0) 92%)",
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(11,12,13,0.15) 0%, rgba(11,12,13,0.4) 60%, #101110 100%)",
            }}
          />
        </div>

        <div className="relative z-10 mx-auto max-w-[1440px] px-4 pt-16 sm:px-6 lg:pt-20 space-y-12">
          <div className="mx-auto max-w-2xl text-center space-y-5">
            <h1 className="text-4xl font-semibold tracking-tight text-[#F5F5F0] sm:text-5xl lg:text-[56px] leading-[1.06]">
              From imagination
              <br />
              to geometry.
            </h1>
            <p className="mx-auto max-w-lg text-sm sm:text-base text-[#A8ADA6] leading-relaxed">
              Transform your ideas and photographs into realistic, textured 3D models using
              open-source AI pipelines.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href="/workspace"
                className="inline-flex h-10 items-center justify-center rounded-full bg-[#F5F5F0] px-6 text-sm font-medium text-[#101110] transition-colors duration-150 hover:bg-white"
              >
                Start free
              </Link>
              <a
                href="#studio-dock"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 text-sm font-medium text-[#F5F5F0] transition-colors duration-150 hover:bg-white/10"
              >
                <span>Try 3D input</span>
                <kbd className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#D4D8D2]">
                  G
                </kbd>
              </a>
            </div>

            <p className="text-xs text-[#71776F]">
              Self-hostable open-source models · TRELLIS.2, Hunyuan3D 2.1, TripoSR
            </p>
          </div>

          <HeroStudioDock activeSample={activeSample} onSelectSample={setActiveSample} />
        </div>
      </section>

      {/* How It Works (#product) */}
      <section id="product" className="border-b border-[#2B302B] py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 space-y-8">
          <div className="max-w-xl space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#92978F]">
              Workflow
            </span>
            <h2 className="text-2xl font-semibold tracking-tight text-[#F5F5F0]">
              Built like real 3D production software
            </h2>
          </div>

          <div className="grid grid-cols-1 divide-y divide-[#2B302B] rounded-md border border-[#2B302B] bg-[#171917] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.num} className="p-5 space-y-2">
                <span className="font-mono text-xs text-[#A3E635]">{step.num}</span>
                <h3 className="text-sm font-medium text-[#F5F5F0]">{step.title}</h3>
                <p className="text-xs text-[#92978F] leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Product Showcase / Model Gallery (#explore) */}
      <section id="explore" className="border-b border-[#2B302B] py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#92978F]">
                Sample Assets
              </span>
              <h2 className="text-2xl font-semibold tracking-tight text-[#F5F5F0]">
                Inspect Real GLB Geometry
              </h2>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/workspace">Open Full Workspace</Link>
            </Button>
          </div>

          <ModelGallery
            samples={SAMPLE_GLB_ASSETS}
            activeId={activeSample.id}
            onSelect={(sample) => {
              setActiveSample(sample);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </div>
      </section>

      {/* Capabilities, Formats & Use Cases */}
      <section className="border-b border-[#2B302B] py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="space-y-3">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#92978F]">
                Open-Source Stack
              </span>
              <h2 className="text-xl font-semibold tracking-tight text-[#F5F5F0]">
                Isolated GPU workers & clean mesh pipelines
              </h2>
              <p className="text-xs text-[#92978F] leading-relaxed">
                Each model environment is container-isolated to prevent CUDA conflicts, backed by
                BullMQ job orchestration, Socket.IO progress updates, and S3/R2 signed URLs.
              </p>
            </div>

            <div className="rounded-md border border-[#2B302B] bg-[#171917] p-5 space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#92978F]">
                Supported Formats
              </p>
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between border-b border-[#2B302B] pb-2">
                  <dt className="font-mono text-[#F5F5F0]">GLB</dt>
                  <dd className="text-[#92978F]">Primary binary PBR output</dd>
                </div>
                <div className="flex justify-between border-b border-[#2B302B] pb-2">
                  <dt className="font-mono text-[#F5F5F0]">GLTF</dt>
                  <dd className="text-[#92978F]">Verified JSON + buffer export</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="font-mono text-[#F5F5F0]">OBJ</dt>
                  <dd className="text-[#92978F]">Mesh interchange when enabled</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-md border border-[#2B302B] bg-[#171917] p-5 space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#92978F]">
                Production Use Cases
              </p>
              <ul className="space-y-2 text-xs text-[#92978F]">
                <li className="flex justify-between border-b border-[#2B302B] pb-2">
                  <span className="text-[#F5F5F0]">Game Prototyping</span>
                  <span className="font-mono text-[11px]">Props & concepts</span>
                </li>
                <li className="flex justify-between border-b border-[#2B302B] pb-2">
                  <span className="text-[#F5F5F0]">Industrial Design</span>
                  <span className="font-mono text-[11px]">Single-photo CAD ref</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-[#F5F5F0]">Web & E-Commerce</span>
                  <span className="font-mono text-[11px]">Normalized GLB viewers</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing (#pricing) */}
      <section id="pricing" className="border-b border-[#2B302B] py-16">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 space-y-8">
          <div className="max-w-xl space-y-1.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#92978F]">
              Pricing
            </span>
            <h2 className="text-2xl font-semibold tracking-tight text-[#F5F5F0]">
              Self-host free or scale with managed GPU credits
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {PRICING_PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`flex flex-col justify-between rounded-md border bg-[#171917] p-5 ${
                  plan.primary ? "border-[#A3E635]/50" : "border-[#2B302B]"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-sm font-semibold text-[#F5F5F0]">{plan.name}</h3>
                    <span className="font-mono text-[11px] text-[#71776F]">{plan.period}</span>
                  </div>
                  <p className="font-mono text-2xl font-semibold text-[#F5F5F0]">{plan.price}</p>
                  <p className="text-xs text-[#92978F] leading-relaxed">{plan.description}</p>
                  <ul className="space-y-1.5 border-t border-[#2B302B] pt-3 text-xs text-[#92978F]">
                    {plan.points.map((pt) => (
                      <li key={pt}>· {pt}</li>
                    ))}
                  </ul>
                </div>

                <Button
                  asChild
                  variant={plan.primary ? "default" : "outline"}
                  className="mt-6 w-full"
                >
                  <Link href={plan.href}>{plan.cta}</Link>
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-b border-[#2B302B] py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 space-y-6">
          <div className="space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#92978F]">
              FAQ
            </span>
            <h2 className="text-2xl font-semibold tracking-tight text-[#F5F5F0]">
              Technical Questions
            </h2>
          </div>

          <div className="divide-y divide-[#2B302B] rounded-md border border-[#2B302B] bg-[#171917]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-medium text-[#F5F5F0] cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#92978F] transition-transform duration-150 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[#2B302B] bg-[#101110]/40 px-4 py-3 text-xs text-[#92978F] leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer className="bg-[#101110] py-8">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2 text-xs text-[#92978F]">
            <Box className="h-3.5 w-3.5 text-[#A3E635]" />
            <span className="font-medium text-[#F5F5F0]">MeshForge</span>
            <span>· Open-Source 3D Generation Platform</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-[#71776F]">
            <Link href="/workspace" className="hover:text-[#F5F5F0]">
              Workspace
            </Link>
            <Link href="/dashboard" className="hover:text-[#F5F5F0]">
              Dashboard
            </Link>
            <Link href="/docs" className="hover:text-[#F5F5F0]">
              Documentation
            </Link>
            <Link href="/login" className="hover:text-[#F5F5F0]">
              Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
