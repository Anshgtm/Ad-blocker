"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Image as ImageIcon, Sparkles, Type, Upload, X } from "lucide-react";
import type { AiProviderId, GenerationQuality, GenerationType } from "@platform/shared-types";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_UPLOAD_BYTES,
} from "@platform/shared-validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspaceStore } from "@/stores/workspace-store";

const PROMPT_PRESETS = [
  "A highly realistic futuristic sports car with metallic black paint, carbon fibre details, aggressive headlights, realistic wheels and studio lighting.",
  "Precision aerospace gyroscope core with brushed titanium gimbal rings and glowing emerald energy core.",
  "Vintage mechanical rangefinder camera with brushed silver magnesium body, textured leather grip, and coated glass lens.",
];

export function QuickCreateSection() {
  const router = useRouter();
  const {
    mode,
    provider,
    quality,
    removeBackground,
    draftPrompt,
    draftImagePreviewUrl,
    setMode,
    setProvider,
    setQuality,
    setRemoveBackground,
    setDraftPrompt,
    setDraftImage,
  } = useWorkspaceStore();

  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleImagePick = (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
      setUploadError("Unsupported format. Please choose PNG, JPG, JPEG, or WEBP.");
      return;
    }
    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      setUploadError("Image exceeds the 15 MB maximum limit.");
      return;
    }
    const preview = URL.createObjectURL(file);
    setDraftImage(file, preview);
  };

  const handleLaunchStudio = () => {
    router.push("/workspace");
  };

  return (
    <section id="create" className="border-b border-border/70 bg-zinc-950/60 py-14 sm:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
              Interactive Input
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
              Generate From Text Prompt or Reference Image
            </h2>
          </div>
          <p className="text-xs text-zinc-400">
            Configure your prompt or image below and open directly in the 3D Workspace.
          </p>
        </div>

        <Card>
          <CardContent className="p-5 sm:p-6 space-y-5">
            <Tabs
              value={mode}
              onValueChange={(v) => setMode(v as GenerationType)}
              className="w-full"
            >
              <TabsList className="grid w-full max-w-sm grid-cols-2">
                <TabsTrigger value="text-to-3d" className="gap-1.5">
                  <Type className="h-3.5 w-3.5" />
                  <span>Text-to-3D</span>
                </TabsTrigger>
                <TabsTrigger value="image-to-3d" className="gap-1.5">
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Image-to-3D</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="text-to-3d" className="mt-4 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="landing-prompt">Describe the 3D Object</Label>
                  <Textarea
                    id="landing-prompt"
                    rows={3}
                    value={draftPrompt}
                    onChange={(e) => setDraftPrompt(e.target.value)}
                    placeholder="Describe geometry, materials, colors, and surface details..."
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {PROMPT_PRESETS.map((preset, idx) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDraftPrompt(preset)}
                        className="rounded border border-border bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:border-emerald-500/40 hover:text-zinc-100 cursor-pointer"
                      >
                        Preset {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="image-to-3d" className="mt-4 space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="flex flex-col items-center justify-center rounded-md border border-dashed border-zinc-700 bg-zinc-950/70 p-6 text-center hover:border-emerald-500/50 transition-colors cursor-pointer min-h-[160px]">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => handleImagePick(e.target.files?.[0])}
                    />
                    {draftImagePreviewUrl ? (
                      <div className="space-y-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={draftImagePreviewUrl}
                          alt="Selected reference"
                          className="mx-auto max-h-32 rounded object-contain"
                        />
                        <p className="text-[11px] text-emerald-400">Image ready for 3D Studio</p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <Upload className="mx-auto h-5 w-5 text-zinc-400" />
                        <p className="text-xs font-medium text-zinc-200">
                          Upload PNG, JPG, JPEG, or WEBP
                        </p>
                        <p className="text-[11px] text-zinc-500">Max 15 MB · Single object photo</p>
                      </div>
                    )}
                  </label>

                  <div className="flex flex-col justify-between space-y-3 rounded-md border border-border bg-zinc-950/50 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-zinc-200">Remove Background</p>
                        <p className="text-[11px] text-zinc-500">
                          Isolate subject cleanly via rembg before 3D inference
                        </p>
                      </div>
                      <Switch
                        checked={removeBackground}
                        onCheckedChange={setRemoveBackground}
                      />
                    </div>

                    {draftImagePreviewUrl && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setDraftImage(null, null)}
                        className="self-start h-7 px-2 text-xs text-zinc-400"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Clear selected image</span>
                      </Button>
                    )}

                    {uploadError && <p className="text-xs text-red-400">{uploadError}</p>}
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 pt-2 border-t border-border">
              <div className="space-y-1.5">
                <Label>AI Provider</Label>
                <Select
                  value={provider}
                  onValueChange={(v) => setProvider(v as AiProviderId)}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {mode === "text-to-3d" ? (
                      <>
                        <SelectItem value="txt2img-flux-trellis2">
                          FLUX.1 [schnell] → TRELLIS.2
                        </SelectItem>
                        <SelectItem value="txt2img-flux-triposr">
                          FLUX.1 [schnell] → TripoSR
                        </SelectItem>
                        <SelectItem value="trellis-text">Microsoft TRELLIS Text</SelectItem>
                      </>
                    ) : (
                      <>
                        <SelectItem value="trellis2">Microsoft TRELLIS.2 (4B)</SelectItem>
                        <SelectItem value="hunyuan21">Tencent Hunyuan3D 2.1</SelectItem>
                        <SelectItem value="triposr">TripoSR (MIT)</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Quality</Label>
                <Select
                  value={quality}
                  onValueChange={(v) => setQuality(v as GenerationQuality)}
                >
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

              <div className="flex items-end">
                <Button type="button" className="w-full" onClick={handleLaunchStudio}>
                  <Sparkles className="h-4 w-4" />
                  <span>Open in 3D Studio</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
