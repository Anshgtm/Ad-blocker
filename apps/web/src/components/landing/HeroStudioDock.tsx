"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Eye, Image as ImageIcon, RotateCw, Sparkles, Type } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
    <div className="rounded-md border border-[#2B302B] bg-[#171917] overflow-hidden">
      {/* Studio Dock Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2B302B] bg-[#1C1F1C] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#92978F]">
            Interactive Preview
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {SAMPLE_GLB_ASSETS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onSelectSample(sample)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors duration-150 cursor-pointer ${
                  sample.id === activeSample.id
                    ? "bg-[#222622] text-[#F5F5F0] border border-[#2B302B]"
                    : "text-[#92978F] hover:text-[#F5F5F0]"
                }`}
              >
                {sample.category}
              </button>
            ))}
          </div>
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

      {/* Split Input + 3D Viewport */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Direct User Input Entry Points */}
        <div className="border-b border-[#2B302B] lg:col-span-5 lg:border-b-0 lg:border-r p-5 flex flex-col justify-between gap-5 bg-[#171917]">
          <div className="space-y-4">
            <Tabs
              value={mode}
              onValueChange={(v) => setMode(v as GenerationType)}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="text-to-3d" className="gap-1.5">
                  <Type className="h-3.5 w-3.5" />
                  <span>Text-to-3D</span>
                </TabsTrigger>
                <TabsTrigger value="image-to-3d" className="gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Image-to-3D</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="text-to-3d" className="mt-4">
                <PromptEditor
                  id="hero-prompt"
                  value={draftPrompt}
                  onChange={setDraftPrompt}
                  rows={4}
                />
              </TabsContent>

              <TabsContent value="image-to-3d" className="mt-4">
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
              </TabsContent>
            </Tabs>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1.5">
                <Label>Model Pipeline</Label>
                <Select value={provider} onValueChange={(v) => setProvider(v as AiProviderId)}>
                  <SelectTrigger className="text-xs">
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

              <div className="space-y-1.5">
                <Label>Quality</Label>
                <Select value={quality} onValueChange={(v) => setQuality(v as GenerationQuality)}>
                  <SelectTrigger className="text-xs">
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
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[#2B302B]">
            <Button type="button" size="lg" className="w-full" onClick={handleLaunchWorkspace}>
              <Sparkles className="h-4 w-4" />
              <span>Generate in 3D Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
            <p className="font-mono text-[10px] text-[#71776F] text-center">
              Output: Normalized PBR GLB · Drag viewport to inspect
            </p>
          </div>
        </div>

        {/* Right: Actual 3D Model Showcase */}
        <div className="lg:col-span-7 flex flex-col bg-[#101110]">
          <div className="h-[360px] sm:h-[420px] flex flex-col">
            <ModelViewer modelUrl={activeSample.glbUrl} compact={true} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2B302B] bg-[#171917] px-4 py-2 text-xs">
            <span className="font-medium text-[#F5F5F0]">{activeSample.title}</span>
            <div className="flex items-center gap-3 font-mono text-[11px] text-[#92978F]">
              <span>{activeSample.polygonsEstimate.toLocaleString()} tris</span>
              <span>GLB</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
