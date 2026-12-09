"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Box,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  RefreshCw,
  Sparkles,
  Type,
  Upload,
  X,
} from "lucide-react";
import type {
  AiProviderId,
  GenerationQuality,
  GenerationType,
  ModelFormat,
  ProviderDescriptor,
} from "@platform/shared-types";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_DIMENSION,
  MAX_IMAGE_UPLOAD_BYTES,
  MIN_IMAGE_DIMENSION,
} from "@platform/shared-validation";
import { ModelViewerCanvas } from "@/components/viewer/ModelViewerCanvas";
import { GenerationStatusBadge } from "@/components/workspace/GenerationStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  extractApiErrorMessage,
  generationsApi,
  modelsApi,
  projectsApi,
  providersApi,
  uploadsApi,
} from "@/lib/api-client";
import { SAMPLE_GLB_ASSETS } from "@/lib/sample-catalog";
import { useViewerStore } from "@/stores/viewer-store";
import { useWorkspaceStore } from "@/stores/workspace-store";

const FALLBACK_PROVIDERS: ProviderDescriptor[] = [
  {
    id: "trellis2",
    name: "Microsoft TRELLIS.2 (4B)",
    description: "O-Voxel sparse 3D PBR Image-to-3D (Requires >=24GB VRAM)",
    modes: ["image-to-3d"],
    strategy: "native",
    available: false,
    unavailableReason: "Connect AI Engine service to query live GPU availability",
    minVramGb: 24,
    license: "MIT (core; check nvdiffrast)",
    licenseNotice: "Optional NVIDIA nvdiffrast rendering has non-commercial terms",
    supportsMultiView: true,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
  {
    id: "hunyuan21",
    name: "Tencent Hunyuan3D 2.1",
    description: "Two-stage DiT shape + PBR texture synthesis",
    modes: ["image-to-3d"],
    strategy: "native",
    available: false,
    unavailableReason: "Connect AI Engine service to query live GPU availability",
    minVramGb: 16,
    license: "Hunyuan 3D 2.1 Community License",
    licenseNotice: "Review territorial & MAU restrictions before commercial use",
    supportsMultiView: true,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
  {
    id: "triposr",
    name: "TripoSR",
    description: "Fast single-image reconstruction (~6GB VRAM)",
    modes: ["image-to-3d"],
    strategy: "native",
    available: false,
    unavailableReason: "Connect AI Engine service to query live GPU availability",
    minVramGb: 6,
    license: "MIT",
    licenseNotice: null,
    supportsMultiView: false,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
  {
    id: "txt2img-flux-trellis2",
    name: "FLUX.1 [schnell] → TRELLIS.2",
    description: "Two-stage Text-to-Image (Apache 2.0) into 3D reconstruction",
    modes: ["text-to-3d"],
    strategy: "txt2img-to-3d",
    available: false,
    unavailableReason: "Connect AI Engine service to query live GPU availability",
    minVramGb: 24,
    license: "Apache 2.0 + MIT",
    licenseNotice: null,
    supportsMultiView: false,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
];

function readImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth, height: img.naturalHeight };
      URL.revokeObjectURL(objectUrl);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Invalid or corrupted image file"));
    };
    img.src = objectUrl;
  });
}

function WorkspaceContent() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const {
    mode,
    provider,
    quality,
    outputFormat,
    removeBackground,
    draftPrompt,
    draftImageFile,
    draftImagePreviewUrl,
    activeGenerationId,
    previewUrl,
    previewTitle,
    previewIsSample,
    setMode,
    setProvider,
    setQuality,
    setOutputFormat,
    setRemoveBackground,
    setDraftPrompt,
    setDraftImage,
    setActiveGenerationId,
    setPreviewModel,
  } = useWorkspaceStore();

  const { liveMetrics } = useViewerStore();

  const [prompt, setPrompt] = useState(draftPrompt);
  const [projectId, setProjectId] = useState<string>("none");
  const [uploadedObjectKey, setUploadedObjectKey] = useState<string | null>(null);
  const [uploadedLocalPreview, setUploadedLocalPreview] = useState<string | null>(
    draftImagePreviewUrl
  );
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(
    null
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setDraftPrompt(prompt);
  }, [prompt, setDraftPrompt]);

  useEffect(() => {
    if (draftImageFile && !imageDimensions) {
      void readImageDimensions(draftImageFile)
        .then((dims) => setImageDimensions(dims))
        .catch(() => undefined);
    }
  }, [draftImageFile, imageDimensions]);

  // Sync URL query params (?sample=... or ?generationId=...)
  useEffect(() => {
    const sampleId = searchParams.get("sample");
    const genId = searchParams.get("generationId");
    if (sampleId) {
      const sample = SAMPLE_GLB_ASSETS.find((s) => s.id === sampleId);
      if (sample) {
        setPreviewModel({ url: sample.glbUrl, title: sample.title, isSample: true });
      }
    }
    if (genId) {
      setActiveGenerationId(genId);
    }
  }, [searchParams, setActiveGenerationId, setPreviewModel]);

  const { data: meData } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => import("@/lib/api-client").then((m) => m.authApi.me()),
    retry: false,
  });
  const isAuthenticated = Boolean(meData?.user);

  const { data: providersData } = useQuery({
    queryKey: ["providers"],
    queryFn: () => providersApi.list(),
    enabled: isAuthenticated,
    staleTime: 20_000,
    retry: false,
  });

  const { data: projectsData } = useQuery({
    queryKey: ["projects"],
    queryFn: () => projectsApi.list(),
    enabled: isAuthenticated,
    retry: false,
  });

  const { data: activeGenData } = useQuery({
    queryKey: ["generation", activeGenerationId],
    queryFn: () => generationsApi.getById(activeGenerationId!),
    enabled: Boolean(activeGenerationId),
    refetchInterval: (query) => {
      const status = query.state.data?.generation?.status;
      if (!status || ["completed", "failed", "cancelled"].includes(status)) {
        return false;
      }
      return 3000;
    },
  });

  const activeGeneration = activeGenData?.generation ?? null;

  const { data: activeModelData } = useQuery({
    queryKey: ["model", activeGeneration?.model?.id],
    queryFn: () => modelsApi.getById(activeGeneration!.model!.id),
    enabled: Boolean(activeGeneration?.status === "completed" && activeGeneration?.model?.id),
  });

  // Update viewport automatically when active generation completes
  useEffect(() => {
    if (activeModelData?.viewUrl && activeGeneration) {
      setPreviewModel({
        url: activeModelData.viewUrl,
        title: activeGeneration.prompt || "Generated 3D Asset",
        isSample: false,
      });
    }
  }, [activeModelData, activeGeneration, setPreviewModel]);

  const allProviders = providersData?.providers ?? FALLBACK_PROVIDERS;
  const filteredProviders = useMemo(
    () => allProviders.filter((p) => p.modes.includes(mode)),
    [allProviders, mode]
  );

  // Auto-select first available provider for active mode
  useEffect(() => {
    const currentExists = filteredProviders.some((p) => p.id === provider);
    if (!currentExists && filteredProviders.length > 0) {
      const preferred = filteredProviders.find((p) => p.available) ?? filteredProviders[0]!;
      setProvider(preferred.id);
    }
  }, [filteredProviders, provider, setProvider]);

  const selectedProviderMeta = useMemo(
    () => filteredProviders.find((p) => p.id === provider) ?? filteredProviders[0] ?? null,
    [filteredProviders, provider]
  );

  useEffect(() => {
    if (selectedProviderMeta && !selectedProviderMeta.supportedFormats.includes(outputFormat)) {
      setOutputFormat(selectedProviderMeta.supportedFormats[0] ?? "glb");
    }
  }, [selectedProviderMeta, outputFormat, setOutputFormat]);

  const handleImageSelect = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);

    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
      setUploadError("Unsupported format. Please upload PNG, JPG, JPEG, or WEBP.");
      return;
    }

    if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
      setUploadError("Image exceeds the 15 MB maximum limit.");
      return;
    }

    try {
      const dims = await readImageDimensions(file);
      if (
        dims.width < MIN_IMAGE_DIMENSION ||
        dims.height < MIN_IMAGE_DIMENSION ||
        dims.width > MAX_IMAGE_DIMENSION ||
        dims.height > MAX_IMAGE_DIMENSION
      ) {
        setUploadError(
          `Image dimensions (${dims.width}×${dims.height}) must be between ${MIN_IMAGE_DIMENSION}px and ${MAX_IMAGE_DIMENSION}px.`
        );
        return;
      }

      const preview = URL.createObjectURL(file);
      setImageDimensions(dims);
      setUploadedLocalPreview(preview);
      setDraftImage(file, preview);

      if (!isAuthenticated) {
        setUploadError(
          "Image validated locally. Sign in (with backend running) to upload for GPU generation."
        );
        return;
      }

      setIsUploading(true);
      const uploaded = await uploadsApi.uploadFile(file, dims.width, dims.height);
      setUploadedObjectKey(uploaded.objectKey);
    } catch (err) {
      setUploadError(extractApiErrorMessage(err, "Failed to validate or upload image"));
      setUploadedObjectKey(null);
    } finally {
      setIsUploading(false);
    }
  }, [isAuthenticated, setDraftImage]);

  const createMutation = useMutation({
    mutationFn: () =>
      generationsApi.create({
        projectId: projectId === "none" ? undefined : projectId,
        type: mode,
        prompt: prompt.trim() || undefined,
        imageUrl: mode === "image-to-3d" ? uploadedObjectKey ?? undefined : undefined,
        provider,
        quality,
        outputFormat,
        removeBackground,
      }),
    onSuccess: (res) => {
      setFormError(null);
      setActiveGenerationId(res.generationId);
      void queryClient.invalidateQueries({ queryKey: ["generations"] });
      void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    },
    onError: (err) => {
      setFormError(extractApiErrorMessage(err, "Failed to queue generation"));
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => generationsApi.cancel(id),
    onSuccess: () => {
      if (activeGenerationId) {
        void queryClient.invalidateQueries({ queryKey: ["generation", activeGenerationId] });
      }
      void queryClient.invalidateQueries({ queryKey: ["generations"] });
    },
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => generationsApi.retry(id),
    onSuccess: (res) => {
      setActiveGenerationId(res.generationId);
      void queryClient.invalidateQueries({ queryKey: ["generations"] });
    },
  });

  const handleDownload = async (modelId: string, format: ModelFormat) => {
    try {
      const res = await modelsApi.getDownloadUrl(modelId, format);
      const anchor = document.createElement("a");
      anchor.href = res.downloadUrl;
      anchor.download = res.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (err) {
      setFormError(extractApiErrorMessage(err, "Download failed"));
    }
  };

  const isRunning =
    activeGeneration !== null &&
    ["queued", "started", "preprocessing", "generating", "postprocessing"].includes(
      activeGeneration.status
    );

  const canSubmit =
    !isUploading &&
    !createMutation.isPending &&
    Boolean(selectedProviderMeta?.available) &&
    (mode === "text-to-3d" ? prompt.trim().length >= 4 : Boolean(uploadedObjectKey));

  const statusOverlay = isRunning
    ? {
        title: `Pipeline Stage: ${activeGeneration?.stage || activeGeneration?.status}`,
        subtitle:
          activeGeneration?.progress !== null && activeGeneration?.progress !== undefined
            ? `Model progress: ${activeGeneration.progress}%`
            : "Processing on asynchronous GPU worker via BullMQ...",
        isLoading: true,
      }
    : null;

  const modelRecord = activeModelData?.model ?? activeGeneration?.model ?? null;

  return (
    <div className="mx-auto max-w-[1600px] p-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:min-h-[calc(100vh-5.5rem)]">
        {/* LEFT PANEL: Generation Controls */}
        <Card className="lg:col-span-3 flex flex-col justify-between">
          <div className="p-4 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <h1 className="text-sm font-semibold">Generation Studio</h1>
              </div>
              <Badge variant={providersData?.aiEngineReachable ? "default" : "warning"}>
                {providersData?.aiEngineReachable ? "AI Online" : "AI Offline"}
              </Badge>
            </div>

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

              <TabsContent value="text-to-3d" className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="text-prompt">Prompt</Label>
                  <Textarea
                    id="text-prompt"
                    rows={4}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe geometry, materials, surface finish, and details..."
                  />
                  <p className="text-[11px] text-zinc-500">
                    Min 4 characters. Prompts are validated and optionally enhanced before synthesis.
                  </p>
                </div>
              </TabsContent>

              <TabsContent value="image-to-3d" className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Reference Image (PNG, JPG, JPEG, WEBP)</Label>
                  <label className="flex flex-col items-center justify-center rounded-md border border-dashed border-zinc-700 bg-zinc-950/70 p-4 text-center hover:border-emerald-500/50 transition-colors cursor-pointer">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => void handleImageSelect(e.target.files?.[0])}
                    />
                    {uploadedLocalPreview ? (
                      <div className="relative w-full space-y-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={uploadedLocalPreview}
                          alt="Uploaded reference preview"
                          className="mx-auto max-h-36 rounded object-contain"
                        />
                        <p className="text-[11px] font-mono text-zinc-400">
                          {imageDimensions
                            ? `${imageDimensions.width}×${imageDimensions.height}px`
                            : "Image ready"}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5 py-2">
                        <Upload className="mx-auto h-5 w-5 text-zinc-400" />
                        <p className="text-xs font-medium text-zinc-200">
                          Click to upload object photo
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          Max 15 MB · 128px to 4096px
                        </p>
                      </div>
                    )}
                  </label>

                  {uploadedLocalPreview && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setUploadedLocalPreview(null);
                        setUploadedObjectKey(null);
                        setImageDimensions(null);
                        setDraftImage(null, null);
                      }}
                      className="h-7 px-2 text-xs text-zinc-400"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Clear Image</span>
                    </Button>
                  )}

                  {uploadError && (
                    <p className="text-[11px] text-red-400">{uploadError}</p>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-md border border-border bg-zinc-950/60 px-3 py-2">
                  <div>
                    <p className="text-xs font-medium text-zinc-200">Remove Background</p>
                    <p className="text-[11px] text-zinc-500">Isolate subject with rembg</p>
                  </div>
                  <Switch
                    checked={removeBackground}
                    onCheckedChange={setRemoveBackground}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="img-guidance">Optional Notes / Prompt</Label>
                  <Textarea
                    id="img-guidance"
                    rows={2}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Optional material or symmetry notes..."
                  />
                </div>
              </TabsContent>
            </Tabs>

            <Separator />

            {/* AI Model Provider */}
            <div className="space-y-1.5">
              <Label>AI Model Provider</Label>
              <Select
                value={provider}
                onValueChange={(v) => setProvider(v as AiProviderId)}
              >
                <SelectTrigger className="text-xs">
                  <SelectValue placeholder="Select AI provider" />
                </SelectTrigger>
                <SelectContent>
                  {filteredProviders.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      <div className="flex items-center gap-2">
                        <span>{item.name}</span>
                        {!item.available && (
                          <span className="text-[10px] text-amber-400">(Unavailable)</span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedProviderMeta && (
                <div className="rounded-md border border-border bg-zinc-950/70 p-2.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-zinc-400">Min VRAM: {selectedProviderMeta.minVramGb} GB</span>
                    <Badge variant={selectedProviderMeta.available ? "default" : "warning"}>
                      {selectedProviderMeta.available ? "Ready" : "Unavailable"}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-zinc-500">{selectedProviderMeta.license}</p>
                  {!selectedProviderMeta.available && selectedProviderMeta.unavailableReason && (
                    <p className="text-[11px] text-amber-300">
                      {selectedProviderMeta.unavailableReason}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Quality & Output Format & Project */}
            <div className="grid grid-cols-2 gap-3">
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

              <div className="space-y-1.5">
                <Label>Output Format</Label>
                <Select
                  value={outputFormat}
                  onValueChange={(v) => setOutputFormat(v as ModelFormat)}
                >
                  <SelectTrigger className="text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(selectedProviderMeta?.supportedFormats ?? ["glb"]).map((fmt) => (
                      <SelectItem key={fmt} value={fmt}>
                        {fmt.toUpperCase()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Project Folder</Label>
              <Select value={projectId} onValueChange={setProjectId}>
                <SelectTrigger className="text-xs">
                  <SelectValue placeholder="No project" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {(projectsData?.projects ?? []).map((proj) => (
                    <SelectItem key={proj.id} value={proj.id}>
                      {proj.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {formError && (
              <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {formError}
              </div>
            )}

            <Button
              type="button"
              className="w-full"
              disabled={!canSubmit || isRunning}
              onClick={() => createMutation.mutate()}
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Uploading Image...</span>
                </>
              ) : createMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Queueing Job...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate 3D Model</span>
                </>
              )}
            </Button>
          </div>

          {/* Sample GLB Viewer Switcher (Explicitly labeled sample preview) */}
          <div className="border-t border-border p-4 bg-zinc-950/60 space-y-2">
            <p className="text-[11px] font-medium text-zinc-400">
              Preview Sample GLB Asset (Viewer Check)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_GLB_ASSETS.map((sample) => (
                <Button
                  key={sample.id}
                  type="button"
                  size="sm"
                  variant={previewUrl === sample.glbUrl ? "secondary" : "outline"}
                  className="h-7 px-2 text-[11px]"
                  onClick={() =>
                    setPreviewModel({
                      url: sample.glbUrl,
                      title: sample.title,
                      isSample: true,
                    })
                  }
                >
                  {sample.category}
                </Button>
              ))}
            </div>
          </div>
        </Card>

        {/* CENTER: Interactive 3D Viewport */}
        <div className="lg:col-span-6 min-h-[520px] lg:min-h-[680px]">
          <ModelViewerCanvas
            modelUrl={previewUrl}
            title={previewTitle}
            isSample={previewIsSample}
            statusOverlay={statusOverlay}
          />
        </div>

        {/* RIGHT PANEL: Generation Settings, Mesh Info & Downloads */}
        <Card className="lg:col-span-3 flex flex-col justify-between">
          <div className="p-4 space-y-5">
            <CardHeader className="p-0">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-emerald-400" />
                  <span>Asset Inspector</span>
                </CardTitle>
                {activeGeneration && <GenerationStatusBadge status={activeGeneration.status} />}
              </div>
            </CardHeader>

            {activeGeneration?.isMock && (
              <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Development mock adapter was used (`dev-mock`). Not produced by real GPU model weights.
                </span>
              </div>
            )}

            {activeGeneration?.error && (
              <div className="rounded-md border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300">
                {activeGeneration.error.message}
              </div>
            )}

            <div className="space-y-2.5 text-xs">
              <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                Configuration
              </p>
              <div className="flex justify-between">
                <span className="text-zinc-400">Provider</span>
                <span className="font-mono text-zinc-200">
                  {activeGeneration?.provider ?? provider}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Strategy</span>
                <span className="font-mono text-zinc-200">
                  {activeGeneration?.strategy ?? selectedProviderMeta?.strategy ?? "native"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Output Format</span>
                <span className="font-mono text-zinc-200 uppercase">
                  {modelRecord?.format ?? outputFormat}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Stage</span>
                <span className="font-mono text-zinc-200">
                  {activeGeneration?.stage ?? (previewIsSample ? "sample_preview" : "idle")}
                </span>
              </div>
            </div>

            <Separator />

            <div className="space-y-2.5 text-xs">
              <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                Geometry & Materials
              </p>
              <div className="flex justify-between">
                <span className="text-zinc-400">Polygon Count</span>
                <span className="font-mono text-zinc-200">
                  {modelRecord?.polygonCount ?? liveMetrics?.polygonCount ?? "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Vertices</span>
                <span className="font-mono text-zinc-200">
                  {modelRecord?.metadata.vertexCount ?? liveMetrics?.vertexCount ?? "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Dimensions (m)</span>
                <span className="font-mono text-zinc-200">
                  {modelRecord?.metadata.boundingBox?.dimensions
                    ? modelRecord.metadata.boundingBox.dimensions.join(" × ")
                    : liveMetrics?.dimensions
                      ? liveMetrics.dimensions.join(" × ")
                      : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">PBR Maps</span>
                <span className="font-mono text-zinc-200">
                  {modelRecord?.textureInformation?.maps?.length
                    ? modelRecord.textureInformation.maps.join(", ")
                    : previewIsSample
                      ? "pbrMetallicRoughness"
                      : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">File Size</span>
                <span className="font-mono text-zinc-200">
                  {modelRecord?.fileSize
                    ? `${(modelRecord.fileSize / 1024).toFixed(1)} KB`
                    : "—"}
                </span>
              </div>
            </div>

            {activeGeneration?.intermediateImageUrl && (
              <>
                <Separator />
                <div className="space-y-2">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                    Intermediate 2D Reference
                  </p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeGeneration.intermediateImageUrl}
                    alt="Intermediate 2D concept view"
                    className="w-full rounded-md border border-border object-cover"
                  />
                </div>
              </>
            )}
          </div>

          <div className="border-t border-border p-4 space-y-2.5">
            {isRunning && activeGeneration && (
              <Button
                type="button"
                variant="destructive"
                className="w-full"
                onClick={() => cancelMutation.mutate(activeGeneration.id)}
              >
                Cancel Generation
              </Button>
            )}

            {modelRecord ? (
              <div className="space-y-2">
                {modelRecord.supportedFormats.map((fmt) => (
                  <Button
                    key={fmt}
                    type="button"
                    className="w-full"
                    variant={fmt === "glb" ? "default" : "outline"}
                    onClick={() => void handleDownload(modelRecord.id, fmt)}
                  >
                    <Download className="h-4 w-4" />
                    <span>Download {fmt.toUpperCase()}</span>
                  </Button>
                ))}
              </div>
            ) : previewIsSample && previewUrl ? (
              <Button asChild className="w-full" variant="outline">
                <a href={previewUrl} download>
                  <Download className="h-4 w-4" />
                  <span>Download Sample GLB</span>
                </a>
              </Button>
            ) : (
              <Button type="button" className="w-full" disabled>
                <Box className="h-4 w-4" />
                <span>Download Unavailable</span>
              </Button>
            )}

            {activeGeneration && !isRunning && (
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => retryMutation.mutate(activeGeneration.id)}
              >
                <RefreshCw className="h-4 w-4" />
                <span>Regenerate</span>
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[70vh] items-center justify-center text-xs text-muted-foreground">
          Loading 3D Generation Workspace...
        </div>
      }
    >
      <WorkspaceContent />
    </Suspense>
  );
}
