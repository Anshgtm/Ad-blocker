import mongoose from "mongoose";
import type { AiProviderId, GenerationQuality } from "@platform/shared-types";
import { UsageModel } from "../models/Usage.js";
import { UserModel } from "../models/User.js";
import { AppError } from "../utils/AppError.js";

const PROVIDER_BASE_CREDITS: Record<AiProviderId, number> = {
  trellis2: 10,
  hunyuan21: 10,
  triposr: 4,
  "trellis-text": 8,
  "txt2img-flux-trellis2": 12,
  "txt2img-flux-triposr": 6,
  "hunyuan21-text": 12,
  "dev-mock": 1,
};

const QUALITY_MULTIPLIER: Record<GenerationQuality, number> = {
  draft: 0.75,
  standard: 1,
  high: 1.5,
};

export function calculateGenerationCost(
  provider: AiProviderId,
  quality: GenerationQuality
): number {
  const base = PROVIDER_BASE_CREDITS[provider] ?? 5;
  const mult = QUALITY_MULTIPLIER[quality] ?? 1;
  return Math.max(1, Math.ceil(base * mult));
}

export async function reserveCreditsForGeneration(params: {
  userId: string;
  generationId: mongoose.Types.ObjectId;
  provider: AiProviderId;
  quality: GenerationQuality;
}): Promise<number> {
  const cost = calculateGenerationCost(params.provider, params.quality);

  const updated = await UserModel.findOneAndUpdate(
    { _id: params.userId, credits: { $gte: cost } },
    { $inc: { credits: -cost } },
    { new: true }
  );

  if (!updated) {
    throw new AppError(
      402,
      "INSUFFICIENT_CREDITS",
      `This generation requires ${cost} credits. Please top up your studio balance.`
    );
  }

  await UsageModel.create({
    userId: params.userId,
    generationId: params.generationId,
    creditsUsed: cost,
    action: "charge",
    provider: params.provider,
  });

  return cost;
}

export async function refundCreditsForGeneration(params: {
  userId: string;
  generationId: mongoose.Types.ObjectId;
  provider: AiProviderId;
}): Promise<void> {
  const existingCharge = await UsageModel.findOne({
    userId: params.userId,
    generationId: params.generationId,
    action: "charge",
  });
  if (!existingCharge) return;

  const existingRefund = await UsageModel.findOne({
    userId: params.userId,
    generationId: params.generationId,
    action: "refund",
  });
  if (existingRefund) return;

  await UserModel.updateOne(
    { _id: params.userId },
    { $inc: { credits: existingCharge.creditsUsed } }
  );

  await UsageModel.create({
    userId: params.userId,
    generationId: params.generationId,
    creditsUsed: existingCharge.creditsUsed,
    action: "refund",
    provider: params.provider,
  });
}
