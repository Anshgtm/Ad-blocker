import { Queue } from "bullmq";
import type { Redis } from "ioredis";
import { createRedisConnection } from "../config/redis.js";

export const GENERATION_QUEUE_NAME = "3d-generation";

export interface GenerationJobPayload {
  generationId: string;
  userId: string;
}

let queueConnection: Redis | null = null;
let generationQueue: Queue<GenerationJobPayload> | null = null;

export function getGenerationQueue(): Queue<GenerationJobPayload> {
  if (!generationQueue) {
    queueConnection = createRedisConnection();
    generationQueue = new Queue<GenerationJobPayload>(GENERATION_QUEUE_NAME, {
      connection: queueConnection,
      defaultJobOptions: {
        attempts: 2,
        backoff: { type: "exponential", delay: 3000 },
        removeOnComplete: 200,
        removeOnFail: 200,
      },
    });
  }
  return generationQueue;
}

export async function enqueueGenerationJob(payload: GenerationJobPayload): Promise<void> {
  const queue = getGenerationQueue();
  await queue.add(`gen-${payload.generationId}`, payload, {
    jobId: payload.generationId,
  });
}

export async function cancelQueuedGenerationJob(generationId: string): Promise<void> {
  try {
    const queue = getGenerationQueue();
    const job = await queue.getJob(generationId);
    if (job) {
      await job.remove();
    }
  } catch {
    // Job may already be active or removed
  }
}

export async function closeGenerationQueue(): Promise<void> {
  if (generationQueue) {
    await generationQueue.close();
    generationQueue = null;
  }
  if (queueConnection) {
    await queueConnection.quit().catch(() => undefined);
    queueConnection = null;
  }
}
