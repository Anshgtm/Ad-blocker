"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Check, Layers, ShieldCheck } from "lucide-react";
import { AnimatedCounter } from "@/components/arc/AnimatedCounter";
import { SegmentedControl } from "@/components/arc/SegmentedControl";
import { HeroSection55 } from "@/components/landing/HeroSection55";
import { HeroStudioDock } from "@/components/landing/HeroStudioDock";
import { Navbar } from "@/components/layout/Navbar";
import { ModelGallery } from "@/components/models/ModelGallery";
import { BlurText } from "@/components/reactbits/BlurText";
import { SpotlightCard } from "@/components/reactbits/SpotlightCard";
import { CursorCard } from "@/components/vengeance/CursorCard";
import { FaqAccordion, type FaqAccordionItem } from "@/components/vengeance/FaqAccordion";
import { GlowBorderCard } from "@/components/vengeance/GlowBorderCard";
import { Badge } from "@/components/ui/badge";
import { LiquidButton } from "@/components/ui/liquid-button";
import { PerspectiveGrid } from "@/components/ui/perspective-grid";
import { SAMPLE_GLB_ASSETS, type SampleAsset } from "@/lib/sample-catalog";
import { useWorkspaceStore } from "@/stores/workspace-store";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Describe or upload",
    detail:
      "Write a detailed prompt with silhouette, surface finish, and material notes, or drop a clean PNG, JPG, or WEBP reference image.",
  },
  {
    step: "02",
    title: "AI generates geometry",
    detail:
      "BullMQ dispatches async inference to CUDA workers running open-source TRELLIS.2, Hunyuan3D 2.1, or TripoSR pipelines.",
  },
  {
    step: "03",
    title: "Preview and refine",
    detail:
      "Inspect normals, wireframe topology, PBR metallic roughness, and bounding dimensions in the Three.js studio viewport.",
  },
  {
    step: "04",
    title: "Download your model",
    detail:
      "Export Blender-normalized GLB or GLTF assets backed by signed storage links and complete polygon metadata.",
  },
];

const FORMAT_DETAILS: Record<
  "glb" | "gltf" | "obj",
  { badge: string; headline: string; summary: string; specs: string[] }
> = {
  glb: {
    badge: "Primary Export · Implemented",
    headline: "Binary GLTF 2.0 with Packed PBR Textures",
    summary:
      "Self-contained binary mesh + baseColor, roughness, metallic, and normal maps ready for Three.js, Blender, and Unreal.",
    specs: [
      "Centered at world origin (0, 0, 0) & Y-up normalized",
      "Verified face winding & recalculated vertex normals",
      "Real thumbnail capture + bounding-box dimensions stored",
    ],
  },
  gltf: {
    badge: "Standard JSON · Implemented",
    headline: "Inspectable Scene Graph & Material Manifest",
    summary:
      "JSON scene descriptor for web pipelines needing separate buffer inspection and runtime asset introspection.",
    specs: [
      "Converted via Trimesh / Blender headless pipeline",
      "Preserves scene node hierarchy and PBR factor metadata",
      "Directly streamable into @react-three/fiber viewers",
    ],
  },
  obj: {
    badge: "Roadmap · Geometry Only",
    headline: "Wavefront OBJ Mesh Interchange",
    summary:
      "Optional legacy DCC interchange planned only where full MTL + texture atlas verification passes without geometric loss.",
    specs: [
      "Not enabled on endpoints without active conversion verification",
      "Use GLB or GLTF today for complete PBR material fidelity",
      "Check /docs for live export pipeline capabilities",
    ],
  },
};

const FAQ_ITEMS: FaqAccordionItem[] = [
  {
    question: "Are the landing page 3D assets generated on the fly?",
    answer:
      "No. The models on the landing page are verified sample GLB assets so you can test the Three.js viewer immediately without waiting for GPU allocation. Real inference runs asynchronously inside the CUDA worker when triggered from the authenticated Workspace.",
  },
  {
    question: "Which open-source AI models are integrated?",
    answer:
      "Image-to-3D supports Microsoft TRELLIS.2 (4B), Tencent Hunyuan3D 2.1, and TripoSR (MIT). Text-to-3D uses a decoupled two-stage open-source Text-to-Image → Image-to-3D strategy alongside compatible text-conditioned checkpoints.",
  },
  {
    question: "How is mesh quality normalized before download?",
    answer:
      "Every completed generation passes through a Trimesh, Open3D, and headless Blender post-processing worker that validates manifolds, recalculates normals, centers the origin, computes polygon metadata, and generates a thumbnail before uploading to object storage.",
  },
  {
    question: "Does Text-to-3D or Image-to-3D depend on paid third-party 3D APIs?",
    answer:
      "No. The architecture is self-hostable on your own CUDA GPU instances (RTX/A10/L4/A100) using open-source Python workers, FastAPI, Redis/BullMQ, and S3-compatible object storage.",
  },
];

export default function HomePage() {
  const router = useRouter();
  const [activeSample, setActiveSample] = useState<SampleAsset>(SAMPLE_GLB_ASSETS[0]!);
  const [formatTab, setFormatTab] = useState<"glb" | "gltf" | "obj">("glb");
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  const { setDraftPrompt, setMode, setPreviewModel } = useWorkspaceStore();

  const handleSelectSample = (sample: SampleAsset) => {
    setActiveSample(sample);
    setMode("text-to-3d");
    setDraftPrompt(sample.promptExample);
    setPreviewModel({
      url: sample.glbUrl,
      title: sample.title,
      isSample: true,
    });
  };

  const activeFormat = FORMAT_DETAILS[formatTab];
  const proPrice = billing === "annual" ? 19 : 24;

  return (
    <div className="relative min-h-screen bg-black text-[#F5F5F5]">
      {/* Global 3D Perspective Grid Background */}
      <div className="fixed inset-0 z-0">
        <PerspectiveGrid
          gridSize={22}
          fadeRadius={78}
          className="bg-black dark:bg-black dark:[--fade-stop:#000000]"
        />
      </div>

      <div className="relative z-10 pointer-events-none">
        <Navbar variant="marketing" />

      {/* 1. HERO 55 (Vector Blueprint Route + Pill Prompt Bar) */}
      <HeroSection55 activeSample={activeSample} onSelectSample={handleSelectSample} />

      {/* 2. DOCKED INTERACTIVE 3D STUDIO */}
      <section className="bg-transparent">
        <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 sm:py-20">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 pointer-events-auto">
            <div className="space-y-2">
              <p className="font-mono text-xs uppercase tracking-wider text-[#F97316]">
                Interactive Viewport
              </p>
              <BlurText
                as="h2"
                text="Live WebGL Studio Preview"
                className="text-2xl font-semibold tracking-tight text-white sm:text-3xl"
              />
              <p className="max-w-xl text-sm text-[#A1A1AA]">
                Inspect wireframe topology, PBR materials, and switch between Text-to-3D and Image-to-3D before launching the full workspace.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#71717A]">
              <span>Pipelines:</span>
              <CursorCard
                title="TRELLIS.2 (4B)"
                meta="24 GB+ VRAM · MIT"
                description="Primary Image-to-3D sparse structured 3D latent diffusion with high-detail PBR materials and GLB export."
                href="/docs"
              >
                TRELLIS.2
              </CursorCard>
              <span>·</span>
              <CursorCard
                title="Hunyuan3D 2.1"
                meta="20 GB+ VRAM · Apache/Tencent"
                description="High-resolution geometry + 2K multi-view albedo and normal synthesis pipeline."
                href="/docs"
              >
                Hunyuan3D 2.1
              </CursorCard>
              <span>·</span>
              <CursorCard
                title="TripoSR"
                meta="6 GB+ VRAM · MIT"
                description="Fast feed-forward transformer mesh reconstruction suitable for consumer GPUs and rapid prototyping."
                href="/docs"
              >
                TripoSR
              </CursorCard>
            </div>
          </div>

          <div className="pointer-events-auto">
            <HeroStudioDock activeSample={activeSample} onSelectSample={handleSelectSample} />
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS (React Bits SpotlightCards) */}
      <section id="product" className="bg-transparent">
        <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 sm:py-20">
          <div className="mb-10 max-w-xl space-y-2 pointer-events-auto">
            <p className="font-mono text-xs uppercase tracking-wider text-[#F97316]">
              Asynchronous Pipeline
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              How it works
            </h2>
            <p className="text-sm text-[#A1A1AA]">
              Decoupled Express request orchestration, Redis queues, and dedicated CUDA workers ensure responsive sessions.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 pointer-events-auto">
            {WORKFLOW_STEPS.map((item) => (
              <SpotlightCard key={item.step} className="p-5">
                <div className="space-y-3">
                  <span className="inline-block font-mono text-xs text-[#F97316]">
                    {item.step}
                  </span>
                  <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-[#A1A1AA]">{item.detail}</p>
                </div>
              </SpotlightCard>
            ))}
          </div>
        </div>
      </section>

      {/* 4. SAMPLE ASSET SHOWCASE */}
      <section id="explore" className="bg-transparent">
        <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 sm:py-20">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 pointer-events-auto">
            <div className="space-y-1.5">
              <p className="font-mono text-xs uppercase tracking-wider text-[#F97316]">
                Sample Showcase
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Interactive GLB Showcase
              </h2>
              <p className="text-sm text-[#A1A1AA]">
                Select any sample asset to inspect geometry, polygon counts, and PBR materials in the studio above.
              </p>
            </div>
            <LiquidButton
              size="sm"
              variant="dark"
              borderColor="rgba(255,255,255,0.28)"
              onClick={() => router.push("/workspace")}
            >
              <span>Open Full Workspace</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </LiquidButton>
          </div>

          <div className="pointer-events-auto">
            <ModelGallery
              samples={SAMPLE_GLB_ASSETS}
              activeId={activeSample.id}
              onSelect={handleSelectSample}
            />
          </div>
        </div>
      </section>

      {/* 5. SUPPORTED FORMATS & PRODUCTION USE CASES */}
      <section className="bg-transparent">
        <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 sm:py-20">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 pointer-events-auto">
            <SpotlightCard className="lg:col-span-6" spotlightColor="rgba(255, 255, 255, 0.06)">
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#A1A1AA]">
                    <Layers className="h-3.5 w-3.5 text-[#F97316]" />
                    <span>Supported Export Formats</span>
                  </div>
                  <SegmentedControl
                    label="Export format inspector"
                    value={formatTab}
                    onValueChange={(v) => setFormatTab(v as "glb" | "gltf" | "obj")}
                    options={[
                      { value: "glb", label: "GLB" },
                      { value: "gltf", label: "GLTF" },
                      { value: "obj", label: "OBJ" },
                    ]}
                  />
                </div>

                <div className="space-y-3 rounded-lg border border-white/10 bg-[#040406] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">
                      {activeFormat.headline}
                    </h3>
                    <Badge variant={formatTab === "obj" ? "outline" : "default"}>
                      {activeFormat.badge}
                    </Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-[#A1A1AA]">
                    {activeFormat.summary}
                  </p>
                  <ul className="space-y-1.5 pt-2">
                    {activeFormat.specs.map((spec) => (
                      <li key={spec} className="flex items-center gap-2 text-xs text-[#A1A1AA]">
                        <Check className="h-3.5 w-3.5 shrink-0 text-[#F97316]" />
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </SpotlightCard>

            <SpotlightCard className="lg:col-span-6" spotlightColor="rgba(249, 115, 22, 0.12)">
              <div className="space-y-4">
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#A1A1AA]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#F97316]" />
                  <span>Production Use Cases</span>
                </div>
                <div className="grid grid-cols-1 gap-3.5 pt-1 text-xs leading-relaxed text-[#A1A1AA] sm:grid-cols-2">
                  <div className="space-y-1.5 rounded-lg border border-white/10 bg-[#040406] p-4">
                    <p className="font-medium text-white">Product Design</p>
                    <p>
                      Convert studio reference photos into rotatable inspection assets with real dimensions and triangle budgets.
                    </p>
                  </div>
                  <div className="space-y-1.5 rounded-lg border border-white/10 bg-[#040406] p-4">
                    <p className="font-medium text-white">Game Blockouts</p>
                    <p>
                      Rapidly block out props, terrain kits, and architectural modular pieces into Blender or Godot.
                    </p>
                  </div>
                  <div className="space-y-1.5 rounded-lg border border-white/10 bg-[#040406] p-4">
                    <p className="font-medium text-white">Web & XR Previews</p>
                    <p>
                      Deliver self-contained compressed GLB files compatible with Three.js and WebXR runtimes.
                    </p>
                  </div>
                  <div className="space-y-1.5 rounded-lg border border-white/10 bg-[#040406] p-4">
                    <p className="font-medium text-white">Private Infrastructure</p>
                    <p>
                      Deploy behind VPC firewalls on CUDA nodes with strict JWT ownership validation and isolated Python workers.
                    </p>
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </div>
        </div>
      </section>

      {/* 6. PRICING */}
      <section id="pricing" className="bg-transparent">
        <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 sm:py-20">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 pointer-events-auto">
            <div className="space-y-1.5">
              <p className="font-mono text-xs uppercase tracking-wider text-[#F97316]">
                Deployment Tiers
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Transparent Infrastructure Plans
              </h2>
              <p className="text-sm text-[#A1A1AA]">
                Self-host open-source pipelines at zero license fee or provision hosted GPU queue capacity.
              </p>
            </div>
            <SegmentedControl
              label="Billing frequency"
              value={billing}
              onValueChange={(v) => setBilling(v as "monthly" | "annual")}
              options={[
                { value: "monthly", label: "Monthly" },
                {
                  value: "annual",
                  label: "Annual",
                  accessory: (
                    <span className="ml-1 rounded bg-[#F97316]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#F97316]">
                      -20%
                    </span>
                  ),
                },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 pointer-events-auto">
            <SpotlightCard className="flex flex-col justify-between">
              <div className="space-y-5">
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-white">Self-Hosted OSS</h3>
                  <div className="flex items-baseline gap-1 font-mono text-2xl font-semibold text-white">
                    <span>$</span>
                    <AnimatedCounter value={0} className="!text-2xl !font-mono" />
                  </div>
                  <p className="text-xs text-[#A1A1AA]">
                    Full monorepo: Next.js studio, Express API, Redis worker, and CUDA inference containers.
                  </p>
                </div>
                <LiquidButton
                  variant="dark"
                  size="sm"
                  borderColor="rgba(255,255,255,0.25)"
                  className="w-full min-h-10"
                  onClick={() => router.push("/docs")}
                >
                  Read Setup Docs
                </LiquidButton>
              </div>
            </SpotlightCard>

            <GlowBorderCard
              gradientColors={[
                "#F97316",
                "#FB923C",
                "#27272A",
                "#27272A",
                "#FFFFFF",
                "#F97316",
                "#27272A",
                "#27272A",
                "#FB923C",
                "#F97316",
              ]}
              className="h-full bg-[#060608]/90 border-white/10 backdrop-blur-sm"
            >
              <div className="flex h-full flex-col justify-between space-y-5 p-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium text-white">Pro Studio Queue</h3>
                    <Badge variant="default">Placeholder Tier</Badge>
                  </div>
                  <div className="flex items-baseline gap-1 font-mono text-2xl font-semibold text-white">
                    <span>$</span>
                    <AnimatedCounter value={proPrice} className="!text-2xl !font-mono" />
                    <span className="text-xs font-normal text-[#71717A]">/mo</span>
                  </div>
                  <p className="text-xs text-[#A1A1AA]">
                    Priority GPU worker allocation, TRELLIS.2 high PBR quality, and private asset storage.
                  </p>
                </div>
                <LiquidButton
                  size="sm"
                  variant="dark"
                  fillColor="#F97316"
                  activeTextColor="#0B0B0C"
                  borderColor="rgba(249,115,22,0.7)"
                  className="w-full min-h-10"
                  onClick={() => router.push("/workspace")}
                >
                  Start Building
                </LiquidButton>
              </div>
            </GlowBorderCard>

            <SpotlightCard className="flex flex-col justify-between">
              <div className="space-y-5">
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-white">Dedicated Cluster</h3>
                  <p className="font-mono text-2xl font-semibold text-white">Custom</p>
                  <p className="text-xs text-[#A1A1AA]">
                    Isolated multi-GPU inference pods with custom Blender automation hooks and SLA.
                  </p>
                </div>
                <LiquidButton
                  variant="accent"
                  size="sm"
                  textColor="#818cf8"
                  borderColor="rgba(97,95,255,0.55)"
                  className="w-full min-h-10"
                  onClick={() => router.push("/docs")}
                >
                  Architecture Guide
                </LiquidButton>
              </div>
            </SpotlightCard>
          </div>
        </div>
      </section>

      {/* 7. FAQ */}
      <section id="faq" className="bg-transparent">
        <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 pointer-events-auto">
          <h2 className="mb-6 text-xl font-semibold text-white">
            Frequently Asked Questions
          </h2>
          <FaqAccordion items={FAQ_ITEMS} defaultOpenIndex={0} />
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-transparent">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-8 text-xs text-[#71717A] sm:px-6 pointer-events-auto">
          <span>MeshForge — Open-source AI 3D Creation Studio</span>
          <div className="flex items-center gap-5">
            <Link href="/workspace" className="hover:text-white">
              Workspace
            </Link>
            <Link href="/dashboard" className="hover:text-white">
              Dashboard
            </Link>
            <Link href="/history" className="hover:text-white">
              History
            </Link>
            <Link href="/docs" className="hover:text-white">
              Docs
            </Link>
          </div>
        </div>
      </footer>
      </div>
    </div>
  );
}
