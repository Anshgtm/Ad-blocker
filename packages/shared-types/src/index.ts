export type GenerationType = "text-to-3d" | "image-to-3d";

export type GenerationStrategy = "native" | "txt2img-to-3d";

export type AiProviderId =
  | "trellis2"
  | "hunyuan21"
  | "triposr"
  | "trellis-text"
  | "txt2img-flux-trellis2"
  | "txt2img-flux-triposr"
  | "hunyuan21-text"
  | "dev-mock";

export type GenerationQuality = "draft" | "standard" | "high";

export type ModelFormat = "glb" | "gltf" | "obj";

export type GenerationStatus =
  | "queued"
  | "started"
  | "preprocessing"
  | "generating"
  | "postprocessing"
  | "completed"
  | "failed"
  | "cancelled";

export interface ProviderDescriptor {
  id: AiProviderId;
  name: string;
  description: string;
  modes: GenerationType[];
  strategy: GenerationStrategy;
  available: boolean;
  unavailableReason: string | null;
  minVramGb: number;
  license: string;
  licenseNotice: string | null;
  supportsMultiView: boolean;
  supportedFormats: ModelFormat[];
  isMock: boolean;
}

export interface UserDto {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  credits: number;
  role: "user" | "admin";
  createdAt: string;
}

export interface ProjectDto {
  id: string;
  userId: string;
  title: string;
  description: string;
  generationCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface MultiViewInput {
  url: string;
  viewAngle: string;
}

export interface GenerationErrorInfo {
  code: string;
  message: string;
}

export interface TextureInformation {
  hasTextures: boolean;
  hasPBR: boolean;
  maps: string[];
  resolution: string | null;
}

export interface BoundingBoxInfo {
  min: [number, number, number];
  max: [number, number, number];
  dimensions: [number, number, number];
}

export interface ModelMetadata {
  vertexCount: number | null;
  boundingBox: BoundingBoxInfo | null;
  isWatertight: boolean | null;
  provider: string;
  processingTimeMs: number | null;
}

export interface ModelExports {
  glb: string;
  gltf?: string;
  obj?: string;
}

export interface ModelDto {
  id: string;
  generationId: string;
  fileUrl: string;
  originalFileUrl: string | null;
  exports: ModelExports;
  supportedFormats: ModelFormat[];
  thumbnailUrl: string | null;
  format: ModelFormat;
  fileSize: number;
  polygonCount: number | null;
  textureInformation: TextureInformation;
  metadata: ModelMetadata;
  createdAt: string;
}

export interface GenerationDto {
  id: string;
  userId: string;
  projectId: string | null;
  type: GenerationType;
  strategy: GenerationStrategy;
  prompt: string | null;
  enhancedPrompt: string | null;
  provider: AiProviderId;
  quality: GenerationQuality;
  requestedFormat: ModelFormat;
  removeBackground: boolean;
  status: GenerationStatus;
  stage: string;
  progress: number | null;
  error: GenerationErrorInfo | null;
  inputImageUrl: string | null;
  inputImages: MultiViewInput[];
  intermediateImageUrl: string | null;
  isMock: boolean;
  model: ModelDto | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface UsageRecordDto {
  id: string;
  generationId: string;
  creditsUsed: number;
  action: "charge" | "refund";
  provider: AiProviderId;
  createdAt: string;
}

export interface DashboardStatsDto {
  totalGenerations: number;
  completedGenerations: number;
  failedGenerations: number;
  activeGenerations: number;
  totalProjects: number;
  creditsRemaining: number;
  creditsUsedTotal: number;
}

export interface GenerationQueuedEvent {
  generationId: string;
  status: "queued";
  stage: string;
}

export interface GenerationStartedEvent {
  generationId: string;
  status: "started";
  provider: AiProviderId;
  stage: string;
}

export interface GenerationProgressEvent {
  generationId: string;
  status: "preprocessing" | "generating";
  stage: string;
  progress: number | null;
}

export interface GenerationPostprocessingEvent {
  generationId: string;
  status: "postprocessing";
  stage: string;
}

export interface GenerationCompletedEvent {
  generationId: string;
  status: "completed";
  modelId: string;
  thumbnailUrl: string | null;
  model: ModelDto;
}

export interface GenerationFailedEvent {
  generationId: string;
  status: "failed" | "cancelled";
  error: GenerationErrorInfo;
}

export interface SocketServerToClientEvents {
  "generation:queued": (payload: GenerationQueuedEvent) => void;
  "generation:started": (payload: GenerationStartedEvent) => void;
  "generation:progress": (payload: GenerationProgressEvent) => void;
  "generation:postprocessing": (payload: GenerationPostprocessingEvent) => void;
  "generation:completed": (payload: GenerationCompletedEvent) => void;
  "generation:failed": (payload: GenerationFailedEvent) => void;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
