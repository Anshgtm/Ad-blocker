import mongoose, { Schema, type Document, type Model } from "mongoose";
import type { AiProviderId } from "@platform/shared-types";

export interface IUsage extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  generationId: mongoose.Types.ObjectId;
  creditsUsed: number;
  action: "charge" | "refund";
  provider: AiProviderId;
  createdAt: Date;
}

const usageSchema = new Schema<IUsage>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    generationId: { type: Schema.Types.ObjectId, ref: "Generation", required: true },
    creditsUsed: { type: Number, required: true },
    action: { type: String, enum: ["charge", "refund"], required: true },
    provider: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

usageSchema.index({ userId: 1, createdAt: -1 });
usageSchema.index({ generationId: 1 });

export const UsageModel: Model<IUsage> =
  mongoose.models.Usage ?? mongoose.model<IUsage>("Usage", usageSchema);
