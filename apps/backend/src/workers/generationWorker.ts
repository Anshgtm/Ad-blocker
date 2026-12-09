import { Worker, type Job } from "bullmq";
import type { Redis } from "ioredis";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { createRedisConnection } from "../config/redis.js";
import { GenerationModel } from "../models/Generation.js";
import { GeneratedModelDoc } from "../models/Model.js";
import {
  dispatchImageGenerationToAi,
  dispatchTextGenerationToAi,
  getAiJobStatus,
} from "../services/aiClientService.js";
import { refundCreditsForGeneration } from "../services/creditService.js";
import { toModelDto } from "../services/serializer.js";
import { emitToUser } from "../sockets/index.js";
import { GENERATION_QUEUE_NAME, type GenerationJobPayload } from "../queues/generationQueue.js";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function processGenerationJob(job: Job<GenerationJobPayload>): Promise<void> {
  const { generationId, userId } = job.data;
  const gen = await GenerationModel.findById(generationId);
  if (!gen) {
    logger.warn({ generationId }, "Generation record missing for queued job");
    return;
  }

  if (gen.status === "cancelled") {
    return;
  }

  gen.status = "started";
  gen.stage = "dispatching_to_ai_worker";
  gen.startedAt = new Date();
  await gen.save();

  emitToUser(userId, "generation:started", {
    generationId,
    status: "started",
    provider: gen.provider,
    stage: gen.stage,
  });

  try {
    const dispatchPayload = {
      generationId,
      provider: gen.provider,
      quality: gen.quality,
      outputFormat: gen.requestedFormat,
      prompt: gen.enhancedPrompt || gen.prompt || undefined,
      imageObjectKey: gen.inputImageUrl || undefined,
      removeBackground: gen.removeBackground,
    };

    const { jobId } =
      gen.type === "image-to-3d"
        ? await dispatchImageGenerationToAi(dispatchPayload)
        : await dispatchTextGenerationToAi(dispatchPayload);

    gen.aiJobId = jobId;
    await gen.save();

    const deadline = Date.now() + env.GENERATION_TIMEOUT_MS;
    let lastStage = "";

    while (Date.now() < deadline) {
      const latestGen = await GenerationModel.findById(generationId);
      if (!latestGen || latestGen.status === "cancelled") {
        await refundCreditsForGeneration({
          userId,
          generationId: gen._id,
          provider: gen.provider,
        });
        emitToUser(userId, "generation:failed", {
          generationId,
          status: "cancelled",
          error: { code: "CANCELLED", message: "Generation cancelled by user" },
        });
        return;
      }

      const aiStatus = await getAiJobStatus(jobId);

      if (aiStatus.status === "completed" && aiStatus.result) {
        const result = aiStatus.result;
        const modelDoc = await GeneratedModelDoc.findOneAndUpdate(
          { generationId: gen._id },
          {
            userId: gen.userId,
            generationId: gen._id,
            fileUrl: result.fileKey,
            originalFileUrl: result.originalFileKey ?? null,
            exports: result.exports,
            supportedFormats: result.supportedFormats,
            thumbnailUrl: result.thumbnailKey ?? null,
            format: gen.requestedFormat,
            fileSize: result.fileSize,
            polygonCount: result.polygonCount,
            textureInformation: result.textureInformation,
            metadata: {
              vertexCount: result.vertexCount,
              boundingBox: result.boundingBox ?? null,
              isWatertight: result.isWatertight ?? null,
              provider: gen.provider,
              processingTimeMs: result.processingTimeMs ?? null,
            },
          },
          { upsert: true, new: true }
        );

        gen.status = "completed";
        gen.stage = "completed";
        gen.progress = aiStatus.progress;
        gen.isMock = Boolean(aiStatus.isMock);
        gen.intermediateImageUrl = aiStatus.intermediateImageKey ?? gen.intermediateImageUrl;
        gen.completedAt = new Date();
        await gen.save();

        const modelDto = await toModelDto(modelDoc);
        emitToUser(userId, "generation:completed", {
          generationId,
          status: "completed",
          modelId: modelDto.id,
          thumbnailUrl: modelDto.thumbnailUrl,
          model: modelDto,
        });
        return;
      }

      if (aiStatus.status === "failed" || aiStatus.status === "cancelled") {
        const errInfo = aiStatus.error ?? {
          code: "AI_INFERENCE_FAILED",
          message: "AI worker failed to complete generation",
        };
        gen.status = aiStatus.status;
        gen.stage = aiStatus.stage;
        gen.error = errInfo;
        gen.completedAt = new Date();
        await gen.save();

        await refundCreditsForGeneration({
          userId,
          generationId: gen._id,
          provider: gen.provider,
        });

        emitToUser(userId, "generation:failed", {
          generationId,
          status: aiStatus.status,
          error: errInfo,
        });
        return;
      }

      if (aiStatus.stage !== lastStage || aiStatus.status !== gen.status) {
        lastStage = aiStatus.stage;
        gen.status = aiStatus.status;
        gen.stage = aiStatus.stage;
        gen.progress = aiStatus.progress;
        gen.isMock = Boolean(aiStatus.isMock);
        if (aiStatus.intermediateImageKey) {
          gen.intermediateImageUrl = aiStatus.intermediateImageKey;
        }
        await gen.save();

        if (aiStatus.status === "postprocessing") {
          emitToUser(userId, "generation:postprocessing", {
            generationId,
            status: "postprocessing",
            stage: aiStatus.stage,
          });
        } else if (aiStatus.status === "preprocessing" || aiStatus.status === "generating") {
          emitToUser(userId, "generation:progress", {
            generationId,
            status: aiStatus.status,
            stage: aiStatus.stage,
            progress: aiStatus.progress,
          });
        }
      }

      await sleep(1500);
    }

    throw new Error("AI generation timed out waiting for GPU worker");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown worker error";
    gen.status = "failed";
    gen.stage = "failed";
    gen.error = { code: "WORKER_ERROR", message };
    gen.completedAt = new Date();
    await gen.save();

    await refundCreditsForGeneration({
      userId,
      generationId: gen._id,
      provider: gen.provider,
    });

    emitToUser(userId, "generation:failed", {
      generationId,
      status: "failed",
      error: gen.error,
    });
    logger.error({ generationId, err: error }, "Generation job failed");
  }
}

let workerConnection: Redis | null = null;
let generationWorker: Worker<GenerationJobPayload> | null = null;

export function startGenerationWorker(): Worker<GenerationJobPayload> {
  if (!generationWorker) {
    workerConnection = createRedisConnection();
    generationWorker = new Worker<GenerationJobPayload>(
      GENERATION_QUEUE_NAME,
      processGenerationJob,
      {
        connection: workerConnection,
        concurrency: 2,
      }
    );

    generationWorker.on("failed", (job, err) => {
      logger.error({ jobId: job?.id, err }, "BullMQ worker job error");
    });
  }
  return generationWorker;
}

export async function stopGenerationWorker(): Promise<void> {
  if (generationWorker) {
    await generationWorker.close();
    generationWorker = null;
  }
  if (workerConnection) {
    await workerConnection.quit().catch(() => undefined);
    workerConnection = null;
  }
}
