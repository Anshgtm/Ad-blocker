import type {
  AiProviderId,
  GenerationQuality,
  ModelFormat,
  ProviderDescriptor,
} from "@platform/shared-types";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

export const CANONICAL_PROVIDER_CATALOG: ProviderDescriptor[] = [
  {
    id: "trellis2",
    name: "Microsoft TRELLIS.2 (4B)",
    description: "Primary Image-to-3D O-Voxel PBR generator",
    modes: ["image-to-3d"],
    strategy: "native",
    available: false,
    unavailableReason: "AI Engine service unreachable or model checkpoint unmounted",
    minVramGb: 24,
    license: "MIT (core; check nvdiffrast)",
    licenseNotice:
      "Optional NVIDIA nvdiffrast/nvdiffrec rendering uses non-commercial terms unless swapped for open-source baking.",
    supportsMultiView: true,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
  {
    id: "hunyuan21",
    name: "Tencent Hunyuan3D 2.1",
    description: "DiT shape + PBR albedo/roughness/metallic painting",
    modes: ["image-to-3d"],
    strategy: "native",
    available: false,
    unavailableReason: "AI Engine service unreachable or model checkpoint unmounted",
    minVramGb: 16,
    license: "Tencent Hunyuan 3D 2.1 Community License",
    licenseNotice:
      "Review territorial restrictions (e.g., EU/UK/South Korea clauses) and MAU limits before commercial deployment.",
    supportsMultiView: true,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
  {
    id: "triposr",
    name: "TripoSR",
    description: "Fast MIT-licensed feed-forward Image-to-3D",
    modes: ["image-to-3d"],
    strategy: "native",
    available: false,
    unavailableReason: "AI Engine service unreachable or model checkpoint unmounted",
    minVramGb: 6,
    license: "MIT",
    licenseNotice: null,
    supportsMultiView: false,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
  {
    id: "trellis-text",
    name: "Microsoft TRELLIS Text (v1)",
    description: "Native text-conditioned 3D checkpoint (TRELLIS v1)",
    modes: ["text-to-3d"],
    strategy: "native",
    available: false,
    unavailableReason: "AI Engine service unreachable or model checkpoint unmounted",
    minVramGb: 16,
    license: "MIT",
    licenseNotice: null,
    supportsMultiView: false,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
  {
    id: "txt2img-flux-trellis2",
    name: "FLUX.1 [schnell] → TRELLIS.2",
    description: "Text-to-Image (Apache 2.0) -> rembg -> TRELLIS.2 Image-to-3D",
    modes: ["text-to-3d"],
    strategy: "txt2img-to-3d",
    available: false,
    unavailableReason: "AI Engine service unreachable or model checkpoint unmounted",
    minVramGb: 24,
    license: "Apache 2.0 + MIT",
    licenseNotice: null,
    supportsMultiView: false,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
  {
    id: "txt2img-flux-triposr",
    name: "FLUX.1 [schnell] → TripoSR",
    description: "Text-to-Image (Apache 2.0) -> rembg -> TripoSR Image-to-3D",
    modes: ["text-to-3d"],
    strategy: "txt2img-to-3d",
    available: false,
    unavailableReason: "AI Engine service unreachable or model checkpoint unmounted",
    minVramGb: 12,
    license: "Apache 2.0 + MIT",
    licenseNotice: null,
    supportsMultiView: false,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
  {
    id: "hunyuan21-text",
    name: "HunyuanDiT → Hunyuan3D 2.1",
    description: "Two-stage HunyuanDiT -> rembg -> Hunyuan3D 2.1 pipeline",
    modes: ["text-to-3d"],
    strategy: "txt2img-to-3d",
    available: false,
    unavailableReason: "AI Engine service unreachable or model checkpoint unmounted",
    minVramGb: 24,
    license: "Tencent Hunyuan Community License",
    licenseNotice: "Review territorial and MAU terms before commercial deployment.",
    supportsMultiView: false,
    supportedFormats: ["glb", "obj"],
    isMock: false,
  },
];

function internalHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "X-Internal-Secret": env.INTERNAL_AI_SERVICE_SECRET,
  };
}

export function enhancePromptText(rawPrompt: string): string {
  const cleaned = rawPrompt.trim().replace(/\s+/g, " ");
  if (cleaned.toLowerCase().includes("3d") || cleaned.toLowerCase().includes("studio")) {
    return cleaned;
  }
  return `${cleaned}, centered isolated object, clean geometry, physically based PBR textures, neutral studio lighting`;
}

export async function fetchAiProvidersStatus(): Promise<{
  aiEngineReachable: boolean;
  providers: ProviderDescriptor[];
}> {
  try {
    const response = await fetch(`${env.AI_ENGINE_URL}/health`, {
      method: "GET",
      headers: internalHeaders(),
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) {
      throw new Error(`AI engine health returned ${response.status}`);
    }
    const data = (await response.json()) as {
      providers?: ProviderDescriptor[];
    };
    if (Array.isArray(data.providers) && data.providers.length > 0) {
      return {
        aiEngineReachable: true,
        providers: data.providers,
      };
    }
    return {
      aiEngineReachable: true,
      providers: CANONICAL_PROVIDER_CATALOG,
    };
  } catch (err) {
    logger.debug({ err }, "AI Engine /health unavailable");
    return {
      aiEngineReachable: false,
      providers: CANONICAL_PROVIDER_CATALOG,
    };
  }
}

export interface DispatchAiJobPayload {
  generationId: string;
  provider: AiProviderId;
  quality: GenerationQuality;
  outputFormat: ModelFormat;
  prompt?: string;
  imageObjectKey?: string;
  removeBackground?: boolean;
}

export interface AiJobStatusPayload {
  jobId: string;
  status: "queued" | "started" | "preprocessing" | "generating" | "postprocessing" | "completed" | "failed" | "cancelled";
  stage: string;
  progress: number | null;
  isMock?: boolean;
  intermediateImageKey?: string | null;
  result?: {
    fileKey: string;
    originalFileKey?: string | null;
    exports: { glb: string; gltf?: string; obj?: string };
    supportedFormats: ModelFormat[];
    thumbnailKey?: string | null;
    fileSize: number;
    polygonCount: number | null;
    vertexCount: number | null;
    boundingBox?: {
      min: [number, number, number];
      max: [number, number, number];
      dimensions: [number, number, number];
    } | null;
    isWatertight?: boolean | null;
    textureInformation: {
      hasTextures: boolean;
      hasPBR: boolean;
      maps: string[];
      resolution: string | null;
    };
    processingTimeMs?: number | null;
  } | null;
  error?: { code: string; message: string } | null;
}

export async function dispatchImageGenerationToAi(
  payload: DispatchAiJobPayload
): Promise<{ jobId: string }> {
  const response = await fetch(`${env.AI_ENGINE_URL}/internal/generate/image`, {
    method: "POST",
    headers: internalHeaders(),
    body: JSON.stringify({
      job_id: payload.generationId,
      provider: payload.provider,
      quality: payload.quality,
      output_format: payload.outputFormat,
      image_key: payload.imageObjectKey,
      prompt: payload.prompt,
      remove_background: payload.removeBackground ?? true,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`AI Engine rejected image job (${response.status}): ${body}`);
  }
  const data = (await response.json()) as { job_id: string };
  return { jobId: data.job_id };
}

export async function dispatchTextGenerationToAi(
  payload: DispatchAiJobPayload
): Promise<{ jobId: string }> {
  const response = await fetch(`${env.AI_ENGINE_URL}/internal/generate/text`, {
    method: "POST",
    headers: internalHeaders(),
    body: JSON.stringify({
      job_id: payload.generationId,
      provider: payload.provider,
      quality: payload.quality,
      output_format: payload.outputFormat,
      prompt: payload.prompt,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`AI Engine rejected text job (${response.status}): ${body}`);
  }
  const data = (await response.json()) as { job_id: string };
  return { jobId: data.job_id };
}

export async function getAiJobStatus(jobId: string): Promise<AiJobStatusPayload> {
  const response = await fetch(`${env.AI_ENGINE_URL}/internal/jobs/${encodeURIComponent(jobId)}`, {
    method: "GET",
    headers: internalHeaders(),
    signal: AbortSignal.timeout(5_000),
  });
  if (!response.ok) {
    throw new Error(`AI Engine job status returned ${response.status}`);
  }
  const raw = (await response.json()) as Record<string, unknown>;
  const rawResult = raw.result as Record<string, unknown> | null | undefined;

  return {
    jobId: String(raw.job_id ?? jobId),
    status: raw.status as AiJobStatusPayload["status"],
    stage: String(raw.stage ?? raw.status ?? "processing"),
    progress: typeof raw.progress === "number" ? raw.progress : null,
    isMock: Boolean(raw.is_mock),
    intermediateImageKey:
      typeof raw.intermediate_image_key === "string" ? raw.intermediate_image_key : null,
    error: (raw.error as { code: string; message: string } | null) ?? null,
    result: rawResult
      ? {
          fileKey: String(rawResult.file_key),
          originalFileKey:
            typeof rawResult.original_file_key === "string"
              ? rawResult.original_file_key
              : null,
          exports: rawResult.exports as { glb: string; gltf?: string; obj?: string },
          supportedFormats: (rawResult.supported_formats as ModelFormat[]) ?? ["glb"],
          thumbnailKey:
            typeof rawResult.thumbnail_key === "string" ? rawResult.thumbnail_key : null,
          fileSize: Number(rawResult.file_size ?? 0),
          polygonCount:
            typeof rawResult.polygon_count === "number" ? rawResult.polygon_count : null,
          vertexCount:
            typeof rawResult.vertex_count === "number" ? rawResult.vertex_count : null,
          boundingBox:
            (rawResult.bounding_box as {
              min: [number, number, number];
              max: [number, number, number];
              dimensions: [number, number, number];
            } | null) ?? null,
          isWatertight:
            typeof rawResult.is_watertight === "boolean" ? rawResult.is_watertight : null,
          textureInformation: (rawResult.texture_information as {
            hasTextures: boolean;
            hasPBR: boolean;
            maps: string[];
            resolution: string | null;
          }) ?? {
            hasTextures: false,
            hasPBR: false,
            maps: [],
            resolution: null,
          },
          processingTimeMs:
            typeof rawResult.processing_time_ms === "number"
              ? rawResult.processing_time_ms
              : null,
        }
      : null,
  };
}

export async function cancelAiJob(jobId: string): Promise<void> {
  await fetch(`${env.AI_ENGINE_URL}/internal/jobs/${encodeURIComponent(jobId)}/cancel`, {
    method: "POST",
    headers: internalHeaders(),
    signal: AbortSignal.timeout(5_000),
  }).catch(() => undefined);
}
