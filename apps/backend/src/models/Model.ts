import mongoose, { Schema, type Document, type Model } from "mongoose";
import type {
  ModelExports,
  ModelFormat,
  ModelMetadata,
  TextureInformation,
} from "@platform/shared-types";

export interface IGeneratedModel extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  generationId: mongoose.Types.ObjectId;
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
  createdAt: Date;
  updatedAt: Date;
}

const modelSchema = new Schema<IGeneratedModel>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    generationId: {
      type: Schema.Types.ObjectId,
      ref: "Generation",
      required: true,
      unique: true,
    },
    fileUrl: { type: String, required: true },
    originalFileUrl: { type: String, default: null },
    exports: {
      glb: { type: String, required: true },
      gltf: { type: String, required: false },
      obj: { type: String, required: false },
    },
    supportedFormats: {
      type: [String],
      enum: ["glb", "gltf", "obj"],
      default: ["glb"],
    },
    thumbnailUrl: { type: String, default: null },
    format: { type: String, enum: ["glb", "gltf", "obj"], default: "glb" },
    fileSize: { type: Number, required: true, min: 0 },
    polygonCount: { type: Number, default: null },
    textureInformation: {
      hasTextures: { type: Boolean, default: false },
      hasPBR: { type: Boolean, default: false },
      maps: { type: [String], default: [] },
      resolution: { type: String, default: null },
    },
    metadata: {
      vertexCount: { type: Number, default: null },
      boundingBox: {
        type: {
          min: { type: [Number], required: true },
          max: { type: [Number], required: true },
          dimensions: { type: [Number], required: true },
        },
        default: null,
      },
      isWatertight: { type: Boolean, default: null },
      provider: { type: String, required: true },
      processingTimeMs: { type: Number, default: null },
    },
  },
  { timestamps: true }
);

modelSchema.index({ userId: 1, createdAt: -1 });

export const GeneratedModelDoc: Model<IGeneratedModel> =
  mongoose.models.Model ?? mongoose.model<IGeneratedModel>("Model", modelSchema);
