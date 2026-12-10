"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowDownRight, ArrowUpRight, Box } from "lucide-react";
import { BlurText } from "@/components/reactbits/BlurText";
import { HeroBlueprintCanvas } from "@/components/reactbits/HeroBlueprintCanvas";
import { LiquidButton } from "@/components/ui/liquid-button";
import { SAMPLE_GLB_ASSETS, type SampleAsset } from "@/lib/sample-catalog";
import { useWorkspaceStore } from "@/stores/workspace-store";

export interface HeroSection55Props {
  activeSample: SampleAsset;
  onSelectSample: (sample: SampleAsset) => void;
}

/**
 * Hero 55-inspired landing hero:
 * Matte obsidian vector blueprint canvas with animated burnt-orange route,
 * left-aligned editorial typography, and a pill-shaped 3D prompt bar.
 */
export function HeroSection55({ activeSample, onSelectSample }: HeroSection55Props) {
  const router = useRouter();
  const { draftPrompt, setDraftPrompt, setMode, setPreviewModel } = useWorkspaceStore();
  const [pulseKey, setPulseKey] = useState(0);

  const activeIndex = Math.max(
    0,
    SAMPLE_GLB_ASSETS.findIndex((item) => item.id === activeSample.id)
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draftPrompt.trim();
    setMode("text-to-3d");
    if (trimmed) {
      setDraftPrompt(trimmed);
    }
    setPreviewModel({
      url: activeSample.glbUrl,
      title: activeSample.title,
      isSample: true,
    });
    router.push("/workspace");
  };

  const handlePickSample = (sample: SampleAsset) => {
    onSelectSample(sample);
    setPulseKey((k) => k + 1);
  };

  return (
    <section className="relative flex min-h-[600px] lg:min-h-[680px] items-center overflow-hidden bg-transparent pointer-events-none">
      <HeroBlueprintCanvas activeRouteIndex={activeIndex} pulseKey={pulseKey} />

      <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 py-20 sm:px-6 lg:py-24">
        <div className="max-w-xl pointer-events-auto">
          <BlurText
            as="h1"
            text={"From imagination\nto 3D geometry."}
            className="text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[58px] lg:leading-[1.06]"
          />

          <p className="mt-5 max-w-md text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
            Describe any concept or upload a photo — our CUDA workers mesh, texture, and deliver clean GLB in minutes.
          </p>

          <form
            onSubmit={handleSubmit}
            className="mt-8 flex max-w-[480px] items-center gap-2 rounded-full border border-white/15 bg-[#121214]/90 p-1.5 pl-4 shadow-[0_24px_60px_rgba(0,0,0,0.7)] backdrop-blur-md transition-colors focus-within:border-white/30"
          >
            <Box className="h-4 w-4 shrink-0 text-[#71717A]" aria-hidden="true" />
            <label htmlFor="hero-55-prompt" className="sr-only">
              Describe a 3D model to generate
            </label>
            <input
              id="hero-55-prompt"
              type="text"
              value={draftPrompt}
              onChange={(e) => setDraftPrompt(e.target.value)}
              placeholder="What should we forge in 3D?"
              className="w-full min-w-0 bg-transparent text-sm text-white placeholder:text-[#71717A] focus:outline-none"
            />
            <LiquidButton
              type="submit"
              size="sm"
              variant="dark"
              fillColor="#F97316"
              activeTextColor="#0B0B0C"
              borderColor="rgba(255,255,255,0.3)"
              className="shrink-0 min-h-10 px-5"
            >
              <span>Generate 3D</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </LiquidButton>
          </form>

          <p className="mt-3.5 text-xs text-[#71717A]">
            Open-source TRELLIS.2 · Hunyuan3D 2.1 · TripoSR · Zero per-seat lock-in
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <LiquidButton
              size="sm"
              variant="dark"
              borderColor="rgba(255,255,255,0.45)"
              onClick={() => {
                setMode("text-to-3d");
                router.push("/workspace");
              }}
            >
              <span>Initialize Studio</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </LiquidButton>

            <LiquidButton
              size="sm"
              variant="accent"
              textColor="#818cf8"
              borderColor="rgba(97,95,255,0.55)"
              onClick={() => {
                document.getElementById("studio-dock")?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <span>Explore System</span>
              <ArrowDownRight className="h-3.5 w-3.5" />
            </LiquidButton>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            {SAMPLE_GLB_ASSETS.map((sample) => {
              const isSelected = sample.id === activeSample.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handlePickSample(sample)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? "border-[#F97316]/60 bg-[#F97316]/12 text-white"
                      : "border-white/10 bg-[#121214]/80 text-[#A1A1AA] hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isSelected ? "bg-[#F97316]" : "bg-[#52525B]"
                    }`}
                  />
                  <span>{sample.category}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
