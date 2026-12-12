"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Box, Cpu, Gamepad2, Globe, Layers, ShieldCheck, Wand2 } from "lucide-react";
import { HeroSection55 } from "@/components/landing/HeroSection55";
import { HeroStudioDock } from "@/components/landing/HeroStudioDock";
import { Navbar } from "@/components/layout/Navbar";
import { BlurText } from "@/components/reactbits/BlurText";
import { ScrollProgressBar, ScrollReveal } from "@/components/reactbits/ScrollReveal";
import { CursorCard } from "@/components/vengeance/CursorCard";
import { TeamRevealGrid, type TeamRevealItem } from "@/components/vengeance/TeamRevealGrid";
import ExpandableBentoGrid, { type BentoGridItem } from "@/components/ui/expandable-bento-grid";
import { LiquidButton } from "@/components/ui/liquid-button";
import { PerspectiveGrid } from "@/components/ui/perspective-grid";
import { SAMPLE_GLB_ASSETS, type SampleAsset } from "@/lib/sample-catalog";
import { useWorkspaceStore } from "@/stores/workspace-store";

const BENTO_CAPABILITIES: BentoGridItem[] = [
  {
    id: "product-design",
    title: "Product Design",
    subtitle: "Studio photos to rotatable 3D inspection meshes",
    description: "Convert reference photography into calibrated PBR assets with bounding dimensions.",
    icon: <Box className="h-6 w-6 text-[#F97316]" />,
    accentClassName: "border-[#F97316]/25 bg-[#F97316]/10",
    href: "/workspace",
    ctaLabel: "Open Studio",
    content: (
      <>
        <p>
          Upload clean studio PNG, JPG, or WEBP product shots and reconstruct watertight geometry with baseColor, roughness, and metallic maps ready for design review.
        </p>
        <p>
          Every output stores real bounding-box dimensions, triangle counts, and a high-resolution thumbnail so teams can inspect proportions directly in Three.js.
        </p>
      </>
    ),
  },
  {
    id: "game-blockouts",
    title: "Game Blockouts",
    subtitle: "Rapid props, terrain kits & modular assets",
    description: "Generate Blender- and Godot-ready Y-up meshes from text prompts or concept art.",
    icon: <Gamepad2 className="h-6 w-6 text-[#818CF8]" />,
    accentClassName: "border-[#6366F1]/25 bg-[#6366F1]/10",
    href: "/workspace",
    ctaLabel: "Try Prompting",
    content: (
      <>
        <p>
          Iterate quickly on environment props, sci-fi hardware, and architectural blockouts using decoupled FLUX.1 → TRELLIS.2 or fast TripoSR pipelines.
        </p>
        <p>
          Inspect wireframe topology overlays directly in the MeshForge viewport before exporting GLB or GLTF assets into your engine pipeline.
        </p>
      </>
    ),
  },
  {
    id: "web-xr",
    title: "Web & XR Previews",
    subtitle: "Self-contained GLB 2.0 for Three.js & WebXR",
    description: "Streamline 3D web experiences with packed binary textures and world-origin alignment.",
    icon: <Globe className="h-6 w-6 text-[#22D3EE]" />,
    accentClassName: "border-[#22D3EE]/25 bg-[#22D3EE]/10",
    href: "/workspace",
    ctaLabel: "Launch Viewer",
    content: (
      <>
        <p>
          MeshForge packages geometry and PBR texture maps into compact binary GLB files designed to stream cleanly into @react-three/fiber and WebXR runtimes.
        </p>
        <p>
          Every asset is centered at world origin (0, 0, 0) with verified face winding so camera framing and OrbitControls behave predictably out of the box.
        </p>
      </>
    ),
  },
  {
    id: "private-infra",
    title: "Private CUDA Infrastructure",
    subtitle: "Self-hostable workers with JWT ownership isolation",
    description: "Run behind VPC firewalls using Express, Redis/BullMQ, FastAPI, and S3 storage.",
    icon: <ShieldCheck className="h-6 w-6 text-[#34D399]" />,
    accentClassName: "border-[#10B981]/25 bg-[#10B981]/10",
    href: "/docs",
    ctaLabel: "Read Docs",
    content: (
      <>
        <p>
          Keep proprietary product concepts and 3D pipelines entirely inside your own GPU infrastructure with zero paid third-party 3D API dependencies.
        </p>
        <p>
          Asynchronous BullMQ queues dispatch jobs to isolated Python CUDA workers with signed object storage URLs and strict per-user job ownership checks.
        </p>
      </>
    ),
  },
  {
    id: "open-models",
    title: "Open-Source AI Models",
    subtitle: "TRELLIS.2 (4B), Hunyuan3D 2.1 & TripoSR",
    description: "Choose the reconstruction checkpoint that matches your GPU VRAM and fidelity target.",
    icon: <Cpu className="h-6 w-6 text-[#A855F7]" />,
    accentClassName: "border-[#A855F7]/25 bg-[#A855F7]/10",
    href: "/docs",
    ctaLabel: "Model Specs",
    content: (
      <>
        <p>
          Switch seamlessly between Microsoft TRELLIS.2 (24 GB+ VRAM, rich PBR materials), Tencent Hunyuan3D 2.1 (20 GB+ VRAM, 2K multi-view textures), and MIT-licensed TripoSR (6 GB+ VRAM).
        </p>
        <p>
          Text-to-3D uses a decoupled two-stage Text-to-Image → Image-to-3D strategy for sharper silhouette control.
        </p>
      </>
    ),
  },
  {
    id: "mesh-normalization",
    title: "Blender Post-Processing",
    subtitle: "Automated manifold checks & normal recalculation",
    description: "Headless Trimesh, Open3D, and Blender normalization before every export.",
    icon: <Wand2 className="h-6 w-6 text-[#F59E0B]" />,
    accentClassName: "border-[#F59E0B]/25 bg-[#F59E0B]/10",
    href: "/docs",
    ctaLabel: "Pipeline Guide",
    content: (
      <>
        <p>
          Completed inference outputs pass through an automated Python post-processing worker using Trimesh, Open3D, and headless Blender.
        </p>
        <p>
          The worker validates manifold topology, recalculates vertex normals, normalizes Y-up orientation, records polygon metadata, and captures preview thumbnails.
        </p>
      </>
    ),
  },
];

export default function HomePage() {
  const router = useRouter();
  const [activeSample, setActiveSample] = useState<SampleAsset>(SAMPLE_GLB_ASSETS[0]!);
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

  return (
    <div className="relative min-h-screen bg-black text-[#F5F5F5]">
      <ScrollProgressBar />

      {/* Global 3D Perspective Grid Background */}
      <div className="fixed inset-0 z-0">
        <PerspectiveGrid
          gridSize={22}
          fadeRadius={92}
          className="bg-black dark:bg-black dark:[--fade-stop:#000000]"
        />
      </div>

      <div className="relative z-10 pointer-events-none">
        <Navbar variant="marketing" />

      {/* 1. HERO 55 (Centered Hero + Pill Prompt Bar) */}
      <HeroSection55 activeSample={activeSample} />

      {/* 2. DOCKED INTERACTIVE 3D STUDIO */}
      <section className="bg-transparent">
        <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 sm:py-20">
          <div className="mb-10 flex flex-col items-center text-center gap-4 pointer-events-auto">
            <div className="space-y-2 flex flex-col items-center">
              <p className="font-mono text-xs uppercase tracking-wider text-[#F97316]">
                Interactive Viewport
              </p>
              <BlurText
                as="h2"
                text="Live WebGL Studio Preview"
                className="text-center text-2xl font-semibold tracking-tight text-white sm:text-3xl"
              />
              <p className="mx-auto max-w-xl text-sm text-[#A1A1AA]">
                Inspect wireframe topology, PBR materials, and switch between Text-to-3D and Image-to-3D before launching the full workspace.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-[#71717A]">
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

          <ScrollReveal delay={0.08} className="pointer-events-auto">
            <HeroStudioDock activeSample={activeSample} onSelectSample={handleSelectSample} />
          </ScrollReveal>
        </div>
      </section>

      {/* 3. SAMPLE ASSET SHOWCASE (Vengeance UI TeamRevealGrid) */}
      <section id="explore" className="bg-transparent pointer-events-auto">
        <ScrollReveal>
          <TeamRevealGrid
            eyebrow="Sample Showcase"
            title="Interactive GLB Showcase"
            description="Hover or select any sample GLB asset to inspect PBR materials, update the live WebGL preview above, or download the mesh."
            activeId={activeSample.id}
            autoPlay={false}
            onActiveChange={(id) => {
              const found = SAMPLE_GLB_ASSETS.find((sample) => sample.id === id);
              if (found) handleSelectSample(found);
            }}
            items={SAMPLE_GLB_ASSETS.map((sample, index): TeamRevealItem => {
              const accents = ["#F97316", "#22D3EE", "#A3E635"] as const;
              const icons = [
                <Box key="box" className="h-6 w-6" />,
                <Cpu key="cpu" className="h-6 w-6" />,
                <Layers key="layers" className="h-6 w-6" />,
              ] as const;
              return {
                id: sample.id,
                name: sample.title,
                role: `${sample.category} · ${sample.polygonsEstimate.toLocaleString()} tris`,
                expertise: `${sample.pbrSummary} — ${sample.promptExample}`,
                meta: `${sample.supportedFormats.join(" / ").toUpperCase()} · SAMPLE GLB`,
                href: `/workspace?sample=${sample.id}`,
                downloadUrl: sample.glbUrl,
                accent: accents[index % accents.length],
                icon: icons[index % icons.length],
              };
            })}
            footerAction={
              <LiquidButton
                size="sm"
                variant="dark"
                borderColor="rgba(255,255,255,0.28)"
                onClick={() => router.push("/workspace")}
              >
                <span>Open Full Workspace</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </LiquidButton>
            }
          />
        </ScrollReveal>
      </section>

      {/* 4. EXPANDABLE BENTO CAPABILITIES */}
      <section id="capabilities" className="bg-transparent">
        <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 sm:py-20 space-y-12">
          <ScrollReveal className="flex flex-col items-center text-center space-y-2 pointer-events-auto">
            <p className="font-mono text-xs uppercase tracking-wider text-[#F97316]">
              Capabilities &amp; Use Cases
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Built for Production 3D Pipelines
            </h2>
            <p className="mx-auto max-w-2xl text-sm text-[#A1A1AA]">
              Click any bento card to inspect architecture specs, supported checkpoints, and mesh post-processing guarantees.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={0.08} className="pointer-events-auto">
            <ExpandableBentoGrid items={BENTO_CAPABILITIES} />
          </ScrollReveal>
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
