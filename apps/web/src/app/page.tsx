"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { useState } from "react";
import {
  ArrowRight,
  Box,
  ChevronDown,
  Cpu,
  Download,
  Image as ImageIcon,
  Layers,
  ShieldCheck,
  Sparkles,
  Type,
  Workflow,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Hero3DShowcase } from "@/components/landing/Hero3DShowcase";
import { QuickCreateSection } from "@/components/landing/QuickCreateSection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SAMPLE_GLB_ASSETS } from "@/lib/sample-catalog";

const PIPELINE_STEPS = [
  {
    step: "01",
    title: "Prompt or Image Input",
    description:
      "Validate text prompts or PNG/JPG/WEBP uploads with dimension checks, presigned storage, and optional rembg background removal.",
  },
  {
    step: "02",
    title: "Queued GPU Dispatch",
    description:
      "Requests enter Redis/BullMQ immediately while Socket.IO streams stage updates from isolated GPU worker containers.",
  },
  {
    step: "03",
    title: "Open-Source 3D Synthesis",
    description:
      "Route to Microsoft TRELLIS.2, Tencent Hunyuan3D 2.1, TripoSR, or FLUX.1 [schnell] + Image-to-3D pipelines.",
  },
  {
    step: "04",
    title: "Mesh Optimization & Export",
    description:
      "Trimesh, Open3D, and headless Blender validate geometry, normalize scale, preserve PBR maps, render thumbnails, and export GLB.",
  },
];

const TECH_STACK = [
  { name: "Microsoft TRELLIS.2", detail: "4B O-Voxel flow-matching PBR Image-to-3D (MIT)" },
  { name: "Hunyuan3D 2.1", detail: "DiT shape + PBR material painting pipeline" },
  { name: "TripoSR", detail: "MIT-licensed low-VRAM feed-forward 3D reconstruction" },
  { name: "FLUX.1 [schnell]", detail: "Apache 2.0 text-to-image stage for Text-to-3D" },
  { name: "Trimesh + Open3D + Blender", detail: "Watertight validation, decimation & GLB export" },
  { name: "Next.js + R3F + Express + BullMQ", detail: "Real-time Socket.IO studio & async worker queue" },
];

const PRICING_TIERS = [
  {
    name: "Developer",
    price: "\$0",
    cadence: "Self-Hosted / Local",
    badge: "Placeholder Beta",
    features: [
      "Full Docker & FastAPI AI Engine",
      "100 starter studio credits",
      "GLB interactive PBR inspector",
      "TripoSR & open-source pipelines",
    ],
    cta: "Start Free",
    href: "/register",
    highlighted: false,
  },
  {
    name: "Pro Studio",
    price: "\$29",
    cadence: "/ month (Placeholder)",
    badge: "Most Popular",
    features: [
      "1,500 monthly generation credits",
      "Priority GPU queue for TRELLIS.2 4B",
      "High-res PBR textures & GLTF/OBJ exports",
      "Project folders & version history",
    ],
    cta: "Get Started",
    href: "/register",
    highlighted: true,
  },
  {
    name: "Enterprise Cluster",
    price: "Custom",
    cadence: "Dedicated GPU Nodes",
    badge: "Self-Hosted VPC",
    features: [
      "Private VPC deployment & S3/R2 storage",
      "Isolated model worker scaling",
      "Custom model checkpoints & audit logs",
      "Commercial license compliance tooling",
    ],
    cta: "Open Workspace",
    href: "/workspace",
    highlighted: false,
  },
];

const FAQS = [
  {
    q: "Does MeshForge rely on paid third-party 3D generation APIs?",
    a: "No. Core generation runs through a self-hostable Python FastAPI AI service engineered for open-source models (TRELLIS.2, Hunyuan3D 2.1, TripoSR, TRELLIS-text, and FLUX.1 [schnell]).",
  },
  {
    q: "What GPU hardware is needed for real 3D model inference?",
    a: "TripoSR can run on ~6 GB VRAM, while full PBR generation with Microsoft TRELLIS.2-4B or Tencent Hunyuan3D 2.1 recommends a Linux NVIDIA GPU with 24 GB+ VRAM (RTX 4090 / A10G / A100).",
  },
  {
    q: "How is Text-to-3D handled when a model only supports Image-to-3D?",
    a: "Native text-conditioned checkpoints (such as TRELLIS-text) run directly when mounted, while composable Text-to-3D uses a transparent two-stage pipeline (FLUX.1 [schnell] -> rembg -> Image-to-3D) and stores the intermediate reference image.",
  },
  {
    q: "Which export formats are supported?",
    a: "GLB is our primary PBR format. GLTF and OBJ are offered only when the active post-processing pipeline explicitly produces and verifies those converted artifacts.",
  },
];

export default function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar variant="marketing" />

      {/* Hero Section */}
      <section className="border-b border-border/70">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="lg:col-span-6 space-y-6"
            >
              <Badge variant="default" className="gap-1.5">
                <Sparkles className="h-3 w-3" />
                <span>Self-Hostable Open-Source 3D Pipeline</span>
              </Badge>

              <h1 className="text-4xl font-semibold tracking-tight text-zinc-50 sm:text-5xl lg:text-6xl leading-[1.08]">
                Turn Your Imagination Into 3D.
              </h1>

              <p className="max-w-xl text-base text-zinc-400 leading-relaxed">
                Convert text prompts or single reference photographs into realistic, PBR-textured,
                mesh-validated GLB assets using open-source inference workers, BullMQ queues,
                and an interactive WebGL studio.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg">
                  <Link href="/workspace">
                    Open 3D Studio
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href="#create">Try Prompt / Image Input</a>
                </Button>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-border pt-6 text-xs">
                <div>
                  <p className="font-mono text-sm font-semibold text-zinc-100">GLB / GLTF</p>
                  <p className="mt-0.5 text-zinc-500">Validated PBR output</p>
                </div>
                <div>
                  <p className="font-mono text-sm font-semibold text-zinc-100">Async GPU</p>
                  <p className="mt-0.5 text-zinc-500">BullMQ + Socket.IO</p>
                </div>
                <div>
                  <p className="font-mono text-sm font-semibold text-zinc-100">Open Weights</p>
                  <p className="mt-0.5 text-zinc-500">Zero paid 3D API lock-in</p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.08 }}
              className="lg:col-span-6"
            >
              <Hero3DShowcase />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Interactive Prompt & Image Input Section */}
      <QuickCreateSection />

      {/* Text-to-3D and Image-to-3D Modes */}
      <section id="modes" className="border-b border-border/70 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
              Generation Modes
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Built for Prompt Synthesis & Single-Image Reconstruction
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-zinc-900">
                  <Type className="h-4 w-4 text-emerald-400" />
                </div>
                <CardTitle className="mt-3 text-base">Text-to-3D Pipeline</CardTitle>
                <CardDescription>
                  Prompt validation, optional prompt enhancement, and native or two-stage
                  FLUX.1 [schnell] synthesis.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-zinc-400">
                <div className="rounded-md border border-border bg-zinc-950 p-3 font-mono text-[11px] text-zinc-300">
                  &quot;A highly realistic futuristic sports car with metallic black paint, carbon
                  fibre details, aggressive headlights, realistic wheels and studio lighting.&quot;
                </div>
                <ul className="space-y-1.5 text-zinc-400">
                  <li>• Supports native TRELLIS-text checkpoints when mounted</li>
                  <li>• Separate transparent Text → Image → 3D strategy</li>
                  <li>• Stores intermediate 2D reference view for inspection</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex h-9 w-9 items-center justify-center rounded-md border border-border bg-zinc-900">
                  <ImageIcon className="h-4 w-4 text-emerald-400" />
                </div>
                <CardTitle className="mt-3 text-base">Image-to-3D Reconstruction</CardTitle>
                <CardDescription>
                  Upload PNG, JPG, JPEG, or WEBP product shots with automated background isolation
                  and PBR material synthesis.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-zinc-400">
                <div className="flex flex-wrap gap-2">
                  <Badge>TRELLIS.2 4B</Badge>
                  <Badge>Hunyuan3D 2.1</Badge>
                  <Badge>TripoSR</Badge>
                </div>
                <ul className="space-y-1.5 text-zinc-400">
                  <li>• Client & server image size, MIME, and dimension validation</li>
                  <li>• Optional rembg foreground segmentation before inference</li>
                  <li>• Extensible schema ready for multi-view image reconstruction</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Example Showcase */}
      <section id="examples" className="border-b border-border/70 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                Sample Output Inspector
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                Interactive Sample GLB Assets
              </h2>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href="/workspace">Load in Workspace</Link>
            </Button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {SAMPLE_GLB_ASSETS.map((sample) => (
              <Card key={sample.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <Badge variant="outline">{sample.category}</Badge>
                    <span className="font-mono text-[11px] text-zinc-500">
                      {sample.polygonsEstimate} tris
                    </span>
                  </div>
                  <CardTitle className="mt-3">{sample.title}</CardTitle>
                  <CardDescription className="line-clamp-2">
                    {sample.promptExample}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-[11px] text-zinc-400">{sample.pbrSummary}</p>
                  <div className="flex items-center gap-2">
                    <Button asChild size="sm" variant="secondary" className="flex-1">
                      <Link href={`/workspace?sample=${sample.id}`}>Inspect in 3D</Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <a href={sample.glbUrl} download>
                        <Download className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-b border-border/70 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
              How It Works
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Asynchronous Pipeline Built for GPU Isolation
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-lg border border-border bg-card p-5 space-y-2.5"
              >
                <span className="font-mono text-xs text-emerald-400">{item.step}</span>
                <h3 className="text-sm font-semibold text-zinc-100">{item.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features & Technology */}
      <section id="technology" className="border-b border-border/70 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                Production Engineering
              </p>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Modular Stack Across Web, Queue, and GPU Workers
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Every model runs inside an isolated container or Python 3.11 environment behind a
                common provider contract—reporting live VRAM readiness and honoring model licenses.
              </p>
              <div className="grid grid-cols-1 gap-3 pt-2 text-xs text-zinc-300">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <span>Private GPU endpoints + HMAC auth + ownership checks</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Workflow className="h-4 w-4 text-emerald-400" />
                  <span>Redis/BullMQ async workers + Socket.IO room updates</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Layers className="h-4 w-4 text-emerald-400" />
                  <span>Presigned S3/R2 uploads & separate raw/optimized GLBs</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {TECH_STACK.map((tech) => (
                <div
                  key={tech.name}
                  className="rounded-lg border border-border bg-card p-4 flex items-start gap-3"
                >
                  <Cpu className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-zinc-100">{tech.name}</p>
                    <p className="mt-1 text-xs text-zinc-400">{tech.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-b border-border/70 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
              Pricing (Initial Preview)
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              Predictable Credit Metering or Full Self-Hosting
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {PRICING_TIERS.map((tier) => (
              <Card
                key={tier.name}
                className={tier.highlighted ? "border-emerald-500/50" : undefined}
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{tier.name}</CardTitle>
                    <Badge variant={tier.highlighted ? "default" : "outline"}>{tier.badge}</Badge>
                  </div>
                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span className="text-3xl font-semibold text-zinc-50">{tier.price}</span>
                    <span className="text-xs text-zinc-400">{tier.cadence}</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-2 text-xs text-zinc-400">
                    {tier.features.map((feat) => (
                      <li key={feat}>• {feat}</li>
                    ))}
                  </ul>
                  <Button
                    asChild
                    className="w-full"
                    variant={tier.highlighted ? "default" : "outline"}
                  >
                    <Link href={tier.href}>{tier.cta}</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">FAQ</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Architecture & Model Questions
          </h2>

          <div className="mt-8 space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="rounded-lg border border-border bg-card">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-medium text-zinc-100 cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-zinc-400 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-border px-4 py-3 text-xs text-zinc-400 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-zinc-950 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <Box className="h-4 w-4 text-emerald-400" />
            <span className="font-medium text-zinc-200">MeshForge AI</span>
            <span>· Open-Source Text-to-3D & Image-to-3D Platform</span>
          </div>
          <div className="flex items-center gap-5 text-xs text-zinc-500">
            <Link href="/workspace" className="hover:text-zinc-200">
              Studio
            </Link>
            <Link href="/dashboard" className="hover:text-zinc-200">
              Dashboard
            </Link>
            <Link href="/login" className="hover:text-zinc-200">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
