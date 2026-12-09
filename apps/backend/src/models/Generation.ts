import mongoose, { Schema, type Document, type Model } from "mongoose";
import type {
  AiProviderId,
  GenerationQuality,
  GenerationStatus,
  GenerationStrategy,
  GenerationType,
  ModelFormat,
  MultiViewInput,
} from "@platform/shared-types";

export interface IGeneration extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId | null;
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
  error: { code: string; message: string } | null;
  inputImageUrl: string | null;
  inputImages: MultiViewInput[];
  intermediateImageUrl: string | null;
  aiJobId: string | null;
  isMock: boolean;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const generationSchema = new Schema<IGeneration>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null },
    type: { type: String, enum: ["text-to-3d", "image-to-3d"], required: true },
    strategy: { type: String, enum: ["native", "txt2img-to-3d"], default: "native" },
    prompt: { type: String, default: null },
    enhancedPrompt: { type: String, default: null },
    provider: {
      type: String,
      enum: [
        "trellis2",
        "hunyuan21",
        "triposr",
        "trellis-text",
        "txt2img-flux-trellis2",
        "txt2img-flux-triposr",
        "hunyuan21-text",
        "dev-mock",
      ],
      required: true,
    },
    quality: { type: String, enum: ["draft", "standard", "high"], default: "standard" },
    requestedFormat: { type: String, enum: ["glb", "gltf", "obj"], default: "glb" },
    removeBackground: { type: Boolean, default: true },
    status: {
      type: String,
      enum: [
        "queued",
        "started",
        "preprocessing",
        "generating",
        "postprocessing",
        "completed",
        "failed",
        "cancelled",
      ],
      default: "queued",
    },
    stage: { type: String, default: "queued" },
    progress: { type: Number, default: null },
    error: {
      type: {
        code: { type: String, required: true },
        message: { type: String, required: true },
      },
      default: null,
    },
    inputImageUrl: { type: String, default: null },
    inputImages: {
      type: [
        {
          url: { type: String, required: true },
          viewAngle: { type: String, required: true },
        },
      ],
      default: [],
    },
    intermediateImageUrl: { type: String, default: null },
    aiJobId: { type: String, default: null },
    isMock: { type: Boolean, default: false },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

generationSchema.index({ userId: 1, createdAt: -1 });
generationSchema.index({ projectId: 1, createdAt: -1 });
generationSchema.index({ status: 1, createdAt: -1 });

export const GenerationModel: Model<IGeneration> =
  mongoose.models.Generation ?? mongoose.model<IGeneration>("Generation", generationSchema);
