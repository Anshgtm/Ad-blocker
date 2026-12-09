"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  Box,
  Eye,
  Image as ImageIcon,
  Layers,
  RotateCw,
  Sparkles,
  Type,
} from "lucide-react";
import type { AiProviderId, GenerationQuality, GenerationType } from "@platform/shared-types";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_UPLOAD_BYTES,
} from "@platform/shared-validation";
import { ModelViewer } from "@/components/viewer/ModelViewerCanvas";
import { ImageUploader } from "@/components/workspace/ImageUploader";
import { PromptEditor } from "@/components/workspace/PromptEditor";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SAMPLE_GLB_ASSETS, type SampleAsset } from "@/lib/sample-catalog";
import { useViewerStore } from "@/stores/viewer-store";
import { useWorkspaceStore } from "@/stores/workspace-store";

export function HeroStudioDock({
  activeSample,
  onSelectSample,
}: {
  activeSample: SampleAsset;
  onSelectSample: (sample: SampleAsset) => void;
}) {
  const router = useRouter();
  const { wireframe, autoRotate, setWireframe, setAutoRotate } = useViewerStore();
  const {
    mode,
    provider,
    quality,
    draftPrompt,
    draftImagePreviewUrl,
    setMode,
    setProvider,
    setQuality,
    setDraftPrompt,
    setDraftImage,
    setPreviewModel,
  } = useWorkspaceStore();

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);

  const handleImagePick = (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
      setUploadError("Only PNG, JPG, JPEG, and WEBP images are supported.");
      return;
    }
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      setUploadError("Maximum file size is 15 MB.");
      return;
    }

    const preview = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      setDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.src = preview;
    setDraftImage(file, preview);
  };

  const handleLaunchWorkspace = () => {
    setPreviewModel({
      url: activeSample.glbUrl,
      title: activeSample.title,
      isSample: true,
    });
    router.push("/workspace");
  };

  return (
    <div
      id="studio-dock"
      className="mx-auto w-full max-w-6xl overflow-hidden rounded-t-xl border border-b-0 border-white/15 bg-[#121413]/95 shadow-[0_-24px_90px_-24px_rgba(20,184,166,0.28)]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* App Window Left Sidebar (matches Tidewater rail style) */}
        <aside className="border-b border-[#2B302B] bg-[#141715] p-3.5 lg:col-span-3 lg:border-b-0 lg:border-r flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between px-1.5 py-1">
              <div className="flex items-center gap-2 text-xs font-medium text-[#F5F5F0]">
                <Box className="h-3.5 w-3.5 text-[#A3E635]" />
                <span>MeshForge Studio</span>
              </div>
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
            </div>

            <div className="space-y-1">
              <p className="px-2 pb-1 font-mono text-[10px] uppercase tracking-wider text-[#71776F]">
                Mode
              </p>
              <button
                type="button"
                onClick={() => setMode("text-to-3d" as GenerationType)}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  mode === "text-to-3d"
                    ? "bg-[#222622] text-[#F5F5F0]"
                    : "text-[#92978F] hover:bg-[#1C1F1C] hover:text-[#F5F5F0]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Type className="h-3.5 w-3.5" />
                  <span>Text-to-3D</span>
                </span>
                <span className="font-mono text-[10px] text-[#71776F]">1</span>
              </button>

              <button
                type="button"
                onClick={() => setMode("image-to-3d" as GenerationType)}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  mode === "image-to-3d"
                    ? "bg-[#222622] text-[#F5F5F0]"
                    : "text-[#92978F] hover:bg-[#1C1F1C] hover:text-[#F5F5F0]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Image-to-3D</span>
                </span>
                <span className="font-mono text-[10px] text-[#71776F]">2</span>
              </button>
            </div>

            <div className="space-y-1">
              <p className="px-2 pb-1 font-mono text-[10px] uppercase tracking-wider text-[#71776F]">
                Sample Assets
              </p>
              {SAMPLE_GLB_ASSETS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => onSelectSample(sample)}
                  className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                    sample.id === activeSample.id
                      ? "bg-[#222622] text-[#F5F5F0]"
                      : "text-[#92978F] hover:bg-[#1C1F1C] hover:text-[#F5F5F0]"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Layers className="h-3.5 w-3.5 shrink-0 text-[#92978F]" />
                    <span className="truncate">{sample.category}</span>
                  </span>
                  <span className="font-mono text-[10px] text-[#71776F]">
                    {sample.polygonsEstimate}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#2B302B] pt-3 space-y-2.5">
            <div className="space-y-1">
              <Label className="text-[11px]">Model Pipeline</Label>
              <Select value={provider} onValueChange={(v) => setProvider(v as AiProviderId)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {mode === "text-to-3d" ? (
                    <>
                      <SelectItem value="txt2img-flux-trellis2">FLUX.1 → TRELLIS.2</SelectItem>
                      <SelectItem value="txt2img-flux-triposr">FLUX.1 → TripoSR</SelectItem>
                      <SelectItem value="trellis-text">TRELLIS Text</SelectItem>
                    </>
                  ) : (
                    <>
                      <SelectItem value="trellis2">TRELLIS.2 (4B)</SelectItem>
                      <SelectItem value="hunyuan21">Hunyuan3D 2.1</SelectItem>
                      <SelectItem value="triposr">TripoSR (MIT)</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-[11px]">Quality</Label>
              <Select value={quality} onValueChange={(v) => setQuality(v as GenerationQuality)}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="standard">Standard</SelectItem>
                  <SelectItem value="high">High PBR</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </aside>

        {/* Main Studio Panel inside App Window */}
        <div className="lg:col-span-9 flex flex-col">
          {/* App Window Top Status Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B302B] bg-[#161917] px-4 py-2.5">
            <div className="flex items-center gap-2.5 text-xs">
              <span className="font-medium text-[#F5F5F0]">
                {mode === "text-to-3d" ? "Text-to-3D Synthesis" : "Image-to-3D Reconstruction"}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[#92978F]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                <span>Ready</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={wireframe ? "default" : "outline"}
                onClick={() => setWireframe(!wireframe)}
                className="h-7 px-2.5 text-xs"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Wireframe</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={autoRotate ? "secondary" : "outline"}
                onClick={() => setAutoRotate(!autoRotate)}
                aria-label="Toggle Auto-Rotate"
                className="h-7 px-2 text-xs"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Input + 3D Preview Split */}
          <div className="grid grid-cols-1 md:grid-cols-12 flex-1">
            <div className="border-b border-[#2B302B] md:col-span-5 md:border-b-0 md:border-r p-4 flex flex-col justify-between gap-4 bg-[#141715]">
              {mode === "text-to-3d" ? (
                <PromptEditor
                  id="hero-prompt"
                  value={draftPrompt}
                  onChange={setDraftPrompt}
                  rows={5}
                />
              ) : (
                <ImageUploader
                  previewUrl={draftImagePreviewUrl}
                  dimensions={dimensions}
                  error={uploadError}
                  onSelectFile={handleImagePick}
                  onClear={() => {
                    setDraftImage(null, null);
                    setDimensions(null);
                    setUploadError(null);
                  }}
                />
              )}

              <Button type="button" className="w-full" onClick={handleLaunchWorkspace}>
                <Sparkles className="h-4 w-4" />
                <span>Generate in Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="md:col-span-7 flex flex-col bg-[#101110]">
              <div className="h-[320px] sm:h-[360px] flex flex-col">
                <ModelViewer modelUrl={activeSample.glbUrl} compact={true} />
              </div>
              <div className="flex items-center justify-between border-t border-[#2B302B] bg-[#161917] px-3.5 py-2 text-xs">
                <span className="font-medium text-[#F5F5F0] truncate">{activeSample.title}</span>
                <span className="font-mono text-[11px] text-[#92978F]">
                  {activeSample.polygonsEstimate.toLocaleString()} tris · GLB
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
