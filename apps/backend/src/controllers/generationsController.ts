import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import type { CreateGenerationInput, ListGenerationsQuery } from "@platform/shared-validation";
import { GenerationModel } from "../models/Generation.js";
import { GeneratedModelDoc } from "../models/Model.js";
import { ProjectModel } from "../models/Project.js";
import { UsageModel } from "../models/Usage.js";
import { UserModel } from "../models/User.js";
import { cancelQueuedGenerationJob, enqueueGenerationJob } from "../queues/generationQueue.js";
import {
  cancelAiJob,
  enhancePromptText,
  fetchAiProvidersStatus,
} from "../services/aiClientService.js";
import {
  refundCreditsForGeneration,
  reserveCreditsForGeneration,
} from "../services/creditService.js";
import { toGenerationDto } from "../services/serializer.js";
import { objectExists, sanitizeObjectKey } from "../services/storageService.js";
import { emitToUser } from "../sockets/index.js";
import { AppError } from "../utils/AppError.js";

export async function createGeneration(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const body = req.body as CreateGenerationInput;

    // 1. Verify project ownership if provided
    if (body.projectId) {
      const project = await ProjectModel.findOne({ _id: body.projectId, userId });
      if (!project) {
        throw new AppError(404, "PROJECT_NOT_FOUND", "Target project not found");
      }
    }

    // 2. Verify provider actually supports the requested mode and is currently available
    const providerStatus = await fetchAiProvidersStatus();
    const provider = providerStatus.providers.find((p) => p.id === body.provider);
    if (!provider) {
      throw new AppError(400, "UNKNOWN_PROVIDER", `Unknown AI provider: ${body.provider}`);
    }
    if (!provider.modes.includes(body.type)) {
      throw new AppError(
        400,
        "PROVIDER_MODE_MISMATCH",
        `Provider ${provider.name} does not support ${body.type}`
      );
    }
    if (!provider.available) {
      throw new AppError(
        503,
        "PROVIDER_UNAVAILABLE",
        provider.unavailableReason ??
          `Provider ${provider.name} is currently unavailable on the AI Engine`
      );
    }
    if (!provider.supportedFormats.includes(body.outputFormat)) {
      throw new AppError(
        400,
        "UNSUPPORTED_FORMAT",
        `Provider ${provider.name} does not support ${body.outputFormat.toUpperCase()} output`
      );
    }

    // 3. Validate uploaded image ownership & existence for Image-to-3D
    let safeImageKey: string | null = null;
    if (body.type === "image-to-3d" && body.imageUrl) {
      safeImageKey = sanitizeObjectKey(body.imageUrl);
      if (!safeImageKey.startsWith(`uploads/${userId}/`)) {
        throw new AppError(403, "FORBIDDEN_IMAGE", "Referenced upload does not belong to user");
      }
      const exists = await objectExists(safeImageKey);
      if (!exists) {
        throw new AppError(400, "IMAGE_NOT_FOUND", "Uploaded reference image was not found");
      }
    }

    // 4. Create generation record & reserve credits atomically
    const generation = new GenerationModel({
      userId,
      projectId: body.projectId ?? null,
      type: body.type,
      strategy: provider.strategy,
      prompt: body.prompt ?? null,
      enhancedPrompt: body.prompt ? enhancePromptText(body.prompt) : null,
      provider: body.provider,
      quality: body.quality,
      requestedFormat: body.outputFormat,
      removeBackground: body.removeBackground,
      status: "queued",
      stage: "queued",
      progress: null,
      inputImageUrl: safeImageKey,
      inputImages: body.inputImages ?? [],
      isMock: provider.isMock,
    });

    await reserveCreditsForGeneration({
      userId,
      generationId: generation._id,
      provider: body.provider,
      quality: body.quality,
    });

    try {
      await generation.save();
      await enqueueGenerationJob({
        generationId: generation._id.toString(),
        userId,
      });
    } catch (queueError) {
      generation.status = "failed";
      generation.stage = "queue_error";
      generation.error = {
        code: "QUEUE_UNAVAILABLE",
        message: "Job queue (Redis/BullMQ) is unavailable",
      };
      await generation.save().catch(() => undefined);
      await refundCreditsForGeneration({
        userId,
        generationId: generation._id,
        provider: body.provider,
      });
      throw new AppError(
        503,
        "QUEUE_UNAVAILABLE",
        "Unable to enqueue 3D generation job (Redis/BullMQ unavailable)",
        queueError instanceof Error ? queueError.message : undefined
      );
    }

    emitToUser(userId, "generation:queued", {
      generationId: generation._id.toString(),
      status: "queued",
      stage: "queued",
    });

    res.status(202).json({
      success: true,
      generationId: generation._id.toString(),
      status: "queued",
    });
  } catch (err) {
    next(err);
  }
}

export async function listGenerations(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const query = req.query as unknown as ListGenerationsQuery;
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const filter: Record<string, unknown> = { userId };
    if (query.type) filter.type = query.type;
    if (query.status) filter.status = query.status;
    if (query.provider) filter.provider = query.provider;
    if (query.projectId) filter.projectId = query.projectId;
    if (query.search) {
      filter.prompt = { $regex: query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    }

    const [items, total, user, totalProjects, completedCount, failedCount, activeCount, usageAgg] =
      await Promise.all([
        GenerationModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        GenerationModel.countDocuments(filter),
        UserModel.findById(userId),
        ProjectModel.countDocuments({ userId }),
        GenerationModel.countDocuments({ userId, status: "completed" }),
        GenerationModel.countDocuments({ userId, status: "failed" }),
        GenerationModel.countDocuments({
          userId,
          status: { $in: ["queued", "started", "preprocessing", "generating", "postprocessing"] },
        }),
        UsageModel.aggregate<{ _id: string; total: number }>([
          { $match: { userId: new mongoose.Types.ObjectId(userId) } },
          { $group: { _id: "$action", total: { $sum: "$creditsUsed" } } },
        ]),
      ]);

    const genIds = items.map((g) => g._id);
    const models = await GeneratedModelDoc.find({ generationId: { $in: genIds } });
    const modelMap = new Map(models.map((m) => [m.generationId.toString(), m]));

    const generations = await Promise.all(
      items.map((g) => toGenerationDto(g, modelMap.get(g._id.toString()) ?? null))
    );

    const charged = usageAgg.find((u) => u._id === "charge")?.total ?? 0;
    const refunded = usageAgg.find((u) => u._id === "refund")?.total ?? 0;

    res.status(200).json({
      success: true,
      generations,
      total,
      page,
      limit,
      stats: {
        totalGenerations: await GenerationModel.countDocuments({ userId }),
        completedGenerations: completedCount,
        failedGenerations: failedCount,
        activeGenerations: activeCount,
        totalProjects,
        creditsRemaining: user?.credits ?? 0,
        creditsUsedTotal: Math.max(0, charged - refunded),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getGenerationById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const gen = await GenerationModel.findOne({
      _id: req.params.id,
      userId: req.user!.id,
    });
    if (!gen) {
      throw new AppError(404, "GENERATION_NOT_FOUND", "Generation job not found");
    }

    const model = await GeneratedModelDoc.findOne({ generationId: gen._id });
    res.status(200).json({
      success: true,
      generation: await toGenerationDto(gen, model),
    });
  } catch (err) {
    next(err);
  }
}

export async function cancelGeneration(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const gen = await GenerationModel.findOne({
      _id: req.params.id,
      userId: req.user!.id,
    });
    if (!gen) {
      throw new AppError(404, "GENERATION_NOT_FOUND", "Generation job not found");
    }

    if (["completed", "failed", "cancelled"].includes(gen.status)) {
      throw new AppError(400, "CANNOT_CANCEL", `Cannot cancel a ${gen.status} generation`);
    }

    gen.status = "cancelled";
    gen.stage = "cancelled";
    gen.completedAt = new Date();
    await gen.save();

    await cancelQueuedGenerationJob(gen._id.toString());
    if (gen.aiJobId) {
      await cancelAiJob(gen.aiJobId);
    }

    await refundCreditsForGeneration({
      userId: req.user!.id,
      generationId: gen._id,
      provider: gen.provider,
    });

    emitToUser(req.user!.id, "generation:failed", {
      generationId: gen._id.toString(),
      status: "cancelled",
      error: { code: "CANCELLED", message: "Generation cancelled by user" },
    });

    res.status(200).json({
      success: true,
      generation: await toGenerationDto(gen),
    });
  } catch (err) {
    next(err);
  }
}

export async function retryGeneration(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const original = await GenerationModel.findOne({
      _id: req.params.id,
      userId: req.user!.id,
    });
    if (!original) {
      throw new AppError(404, "GENERATION_NOT_FOUND", "Generation job not found");
    }

    req.body = {
      projectId: original.projectId?.toString(),
      type: original.type,
      prompt: original.prompt ?? undefined,
      imageUrl: original.inputImageUrl ?? undefined,
      inputImages: original.inputImages ?? [],
      provider: original.provider,
      quality: original.quality,
      outputFormat: original.requestedFormat,
      removeBackground: original.removeBackground,
    };

    await createGeneration(req, res, next);
  } catch (err) {
    next(err);
  }
}
