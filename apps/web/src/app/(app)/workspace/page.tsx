"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Image as ImageIcon,
  Loader2,
  PanelLeftOpen,
  PanelRightOpen,
  Sliders,
  Sparkles,
  Type,
  X,
} from "lucide-react";
import type {
  AiProviderId,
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
import { ErrorState } from "@/components/common/States";
import { Sidebar } from "@/components/layout/Sidebar";
import { ModelViewer } from "@/components/viewer/ModelViewerCanvas";
import { GenerationSettings } from "@/components/workspace/GenerationSettings";
import { deriveViewerState } from "@/components/workspace/GenerationProgress";
import { ImageUploader } from "@/components/workspace/ImageUploader";
import { ModelInspector } from "@/components/workspace/ModelInspector";
import { PromptEditor } from "@/components/workspace/PromptEditor";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  authApi,
  extractApiErrorMessage,
  generationsApi,
  modelsApi,
  projectsApi,
  providersApi,
  uploadsApi,
} from "@/lib/api-client";
import { SAMPLE_GLB_ASSETS } from "@/lib/sample-catalog";
import { useToastStore } from "@/stores/toast-store";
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
    unavailableReason: "Connect AI Engine to query live GPU availability",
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
    unavailableReason: "Connect AI Engine to query live GPU availability",
    minVramGb: 16,
    license: "Hunyuan 3D 2.1 Community License",
    licenseNotice: "Review territorial & MAU restrictions before commercial use",
    supportsMultiView: true,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
  {
    id: "triposr",
    name: "TripoSR (MIT)",
    description: "Fast single-image reconstruction (~6GB VRAM)",
    modes: ["image-to-3d"],
    strategy: "native",
    available: false,
    unavailableReason: "Connect AI Engine to query live GPU availability",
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
    unavailableReason: "Connect AI Engine to query live GPU availability",
    minVramGb: 24,
    license: "Apache 2.0 + MIT",
    licenseNotice: null,
    supportsMultiView: false,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
  {
    id: "trellis-text",
    name: "Microsoft TRELLIS Text (v1)",
    description: "Native text-conditioned 3D checkpoint",
    modes: ["text-to-3d"],
    strategy: "native",
    available: false,
    unavailableReason: "Connect AI Engine to query live GPU availability",
    minVramGb: 16,
    license: "MIT",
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
  const pushToast = useToastStore((s) => s.pushToast);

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

  // Desktop/tablet panel toggles + mobile inspector sheet
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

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
    queryFn: () => authApi.me(),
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
    enabled: Boolean(activeGenerationId && isAuthenticated),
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
    enabled: Boolean(
      isAuthenticated &&
        activeGeneration?.status === "completed" &&
        activeGeneration?.model?.id
    ),
  });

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

  useEffect(() => {
    const exists = filteredProviders.some((p) => p.id === provider);
    if (!exists && filteredProviders.length > 0) {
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

  const handleImageSelect = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setUploadError(null);

      if (
        !ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])
      ) {
        setUploadError("Unsupported format. Upload PNG, JPG, JPEG, or WEBP.");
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
            `Dimensions (${dims.width}×${dims.height}) must be between ${MIN_IMAGE_DIMENSION}px and ${MAX_IMAGE_DIMENSION}px.`
          );
          return;
        }

        const preview = URL.createObjectURL(file);
        setImageDimensions(dims);
        setUploadedLocalPreview(preview);
        setDraftImage(file, preview);

        if (!isAuthenticated) {
          setUploadError("Validated locally. Sign in with backend running to upload to storage.");
          return;
        }

        setIsUploading(true);
        const uploaded = await uploadsApi.uploadFile(file, dims.width, dims.height);
        setUploadedObjectKey(uploaded.objectKey);
        pushToast({ title: "Reference image uploaded", variant: "success" });
      } catch (err) {
        const msg = extractApiErrorMessage(err, "Failed to validate or upload image");
        setUploadError(msg);
        setUploadedObjectKey(null);
      } finally {
        setIsUploading(false);
      }
    },
    [isAuthenticated, pushToast, setDraftImage]
  );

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
      pushToast({ title: "Generation queued", description: `Job ${res.generationId}`, variant: "success" });
      void queryClient.invalidateQueries({ queryKey: ["generations"] });
      void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    },
    onError: (err) => {
      const msg = extractApiErrorMessage(err, "Failed to queue generation");
      setFormError(msg);
      pushToast({ title: "Generation rejected", description: msg, variant: "error" });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => generationsApi.cancel(id),
    onSuccess: () => {
      if (activeGenerationId) {
        void queryClient.invalidateQueries({ queryKey: ["generation", activeGenerationId] });
      }
      void queryClient.invalidateQueries({ queryKey: ["generations"] });
      pushToast({ title: "Generation cancelled" });
    },
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => generationsApi.retry(id),
    onSuccess: (res) => {
      setActiveGenerationId(res.generationId);
      void queryClient.invalidateQueries({ queryKey: ["generations"] });
      pushToast({ title: "Regeneration queued", variant: "success" });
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
      const msg = extractApiErrorMessage(err, "Download failed");
      setFormError(msg);
      pushToast({ title: "Download failed", description: msg, variant: "error" });
    }
  };

  const isRunning =
    activeGeneration !== null &&
    ["queued", "started", "preprocessing", "generating", "postprocessing"].includes(
      activeGeneration.status
    );

  const canSubmit =
    isAuthenticated &&
    !isUploading &&
    !createMutation.isPending &&
    Boolean(selectedProviderMeta?.available) &&
    (mode === "text-to-3d" ? prompt.trim().length >= 4 : Boolean(uploadedObjectKey));

  const viewerState = deriveViewerState({
    generation: activeGeneration,
    hasSelectedImage: Boolean(uploadedLocalPreview),
    hasModelPreview: Boolean(previewUrl),
  });

  const statusOverlay = isRunning
    ? {
        title: viewerState.title,
        subtitle: viewerState.detail,
        isLoading: true,
      }
    : null;

  const modelRecord = activeModelData?.model ?? activeGeneration?.model ?? null;

  const controlsBody = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[#F5F5F0]">Input Mode</span>
        <Badge variant={providersData?.aiEngineReachable ? "success" : "warning"}>
          {providersData?.aiEngineReachable ? "GPU Online" : "GPU Offline"}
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

        <TabsContent value="text-to-3d" className="mt-4">
          <PromptEditor
            id="workspace-prompt"
            value={prompt}
            onChange={setPrompt}
            rows={4}
          />
        </TabsContent>

        <TabsContent value="image-to-3d" className="mt-4 space-y-3">
          <ImageUploader
            previewUrl={uploadedLocalPreview}
            dimensions={imageDimensions}
            error={uploadError}
            isUploading={isUploading}
            onSelectFile={(f) => void handleImageSelect(f)}
            onClear={() => {
              setUploadedLocalPreview(null);
              setUploadedObjectKey(null);
              setImageDimensions(null);
              setDraftImage(null, null);
              setUploadError(null);
            }}
          />

          <PromptEditor
            id="workspace-img-guidance"
            label="Optional Guidance"
            value={prompt}
            onChange={setPrompt}
            rows={2}
            showPresets={false}
          />
        </TabsContent>
      </Tabs>

      <div className="border-t border-[#2B302B] pt-4">
        <GenerationSettings
          mode={mode}
          providers={filteredProviders}
          provider={provider}
          selectedProviderMeta={selectedProviderMeta}
          quality={quality}
          outputFormat={outputFormat}
          removeBackground={removeBackground}
          projectId={projectId}
          projects={projectsData?.projects ?? []}
          onProviderChange={(id) => setProvider(id)}
          onQualityChange={(q) => setQuality(q)}
          onOutputFormatChange={(fmt) => setOutputFormat(fmt)}
          onRemoveBackgroundChange={setRemoveBackground}
          onProjectChange={setProjectId}
        />
      </div>

      {formError && <ErrorState title="Validation Error" message={formError} />}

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

      <div className="border-t border-[#2B302B] pt-4 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#71776F]">
            Sample Assets
          </span>
          {previewUrl && (
            <button
              type="button"
              onClick={() =>
                setPreviewModel({ url: null, title: "Empty Viewport", isSample: false })
              }
              className="font-mono text-[10px] text-[#71776F] hover:text-[#F5F5F0] cursor-pointer"
            >
              Clear Stage
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_GLB_ASSETS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() =>
                setPreviewModel({
                  url: sample.glbUrl,
                  title: sample.title,
                  isSample: true,
                })
              }
              className={`rounded border px-2 py-1 text-[11px] transition-colors cursor-pointer ${
                previewUrl === sample.glbUrl
                  ? "border-[#A3E635]/60 bg-[#222622] text-[#F5F5F0]"
                  : "border-[#2B302B] bg-[#101110] text-[#92978F] hover:text-[#F5F5F0]"
              }`}
            >
              {sample.category}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const inspectorBody = (
    <ModelInspector
      modelName={previewTitle}
      generation={activeGeneration}
      modelRecord={modelRecord}
      liveMetrics={liveMetrics}
      providerLabel={selectedProviderMeta?.name ?? provider}
      outputFormat={outputFormat}
      isSample={previewIsSample}
      previewUrl={previewUrl}
      hasSelectedImage={Boolean(uploadedLocalPreview)}
      isRunning={isRunning}
      onDownloadFormat={(fmt) => {
        if (modelRecord) void handleDownload(modelRecord.id, fmt);
      }}
      onCancel={
        activeGeneration ? () => cancelMutation.mutate(activeGeneration.id) : undefined
      }
      onRegenerate={
        activeGeneration ? () => retryMutation.mutate(activeGeneration.id) : undefined
      }
    />
  );

  return (
    <div className="flex flex-1 flex-col bg-[#101110] lg:min-h-0 lg:overflow-hidden">
      {/* Desktop & Tablet 3-Panel Studio / Mobile Responsive Stack */}
      <div className="flex flex-1 flex-col lg:flex-row lg:min-h-0 lg:overflow-hidden">
        {/* Desktop Left Sidebar */}
        <Sidebar
          title="Controls"
          side="left"
          open={leftOpen}
          onToggle={() => setLeftOpen(false)}
          className="hidden lg:flex w-[310px] shrink-0"
        >
          {controlsBody}
        </Sidebar>

        {/* Center 3D Viewport (Dominant across all breakpoints) */}
        <div className="relative flex flex-1 flex-col min-h-0">
          {!leftOpen && (
            <button
              type="button"
              onClick={() => setLeftOpen(true)}
              aria-label="Open Controls Panel"
              className="hidden lg:inline-flex items-center gap-1.5 absolute left-3 top-14 z-20 rounded border border-[#2B302B] bg-[#171917] px-2.5 py-1.5 text-xs text-[#F5F5F0] hover:bg-[#222622] cursor-pointer"
            >
              <PanelLeftOpen className="h-3.5 w-3.5 text-[#A3E635]" />
              <span>Controls</span>
            </button>
          )}
          {!rightOpen && (
            <button
              type="button"
              onClick={() => setRightOpen(true)}
              aria-label="Open Inspector Panel"
              className="hidden lg:inline-flex items-center gap-1.5 absolute right-3 top-14 z-20 rounded border border-[#2B302B] bg-[#171917] px-2.5 py-1.5 text-xs text-[#F5F5F0] hover:bg-[#222622] cursor-pointer"
            >
              <span>Inspector</span>
              <PanelRightOpen className="h-3.5 w-3.5 text-[#A3E635]" />
            </button>
          )}

          <div className="h-[48vh] min-h-[380px] flex flex-col lg:h-auto lg:flex-1 lg:min-h-0">
            <ModelViewer
              modelUrl={previewUrl}
              title={previewTitle}
              isSample={previewIsSample}
              emptyTitle={viewerState.title}
              emptyDescription={viewerState.detail}
              statusOverlay={statusOverlay}
            />
          </div>

          {/* Mobile & Tablet Bar to open Bottom-Sheet Inspector */}
          <div className="flex items-center justify-between border-t border-[#2B302B] bg-[#171917] px-4 py-2 lg:hidden">
            <span className="font-mono text-[11px] text-[#92978F] truncate">
              {viewerState.title}
            </span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setMobileInspectorOpen(true)}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Inspector & Export</span>
            </Button>
          </div>
        </div>

        {/* Desktop Right Inspector Sidebar */}
        <Sidebar
          title="Inspector"
          side="right"
          open={rightOpen}
          onToggle={() => setRightOpen(false)}
          className="hidden lg:flex w-[300px] shrink-0"
        >
          {inspectorBody}
        </Sidebar>

        {/* Mobile / Tablet Stacked Controls */}
        <div className="border-t border-[#2B302B] bg-[#171917] p-4 lg:hidden">
          {controlsBody}
        </div>
      </div>

      {/* Mobile / Tablet Bottom-Sheet Inspector */}
      {mobileInspectorOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/70 lg:hidden">
          <div className="max-h-[82vh] overflow-y-auto rounded-t-lg border-t border-[#2B302B] bg-[#171917] p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-[#2B302B] pb-3">
              <span className="font-mono text-xs uppercase tracking-wider text-[#92978F]">
                Model Inspector
              </span>
              <button
                type="button"
                onClick={() => setMobileInspectorOpen(false)}
                aria-label="Close Inspector"
                className="rounded p-1 text-[#92978F] hover:text-[#F5F5F0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {inspectorBody}
          </div>
        </div>
      )}
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[70vh] items-center justify-center bg-[#101110] text-xs text-[#92978F]">
          Loading 3D Workspace...
        </div>
      }
    >
      <WorkspaceContent />
    </Suspense>
  );
}
