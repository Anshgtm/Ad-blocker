import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "./logger.js";

export function createRedisConnection(): Redis {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
    retryStrategy: (times) => {
      if (env.NODE_ENV === "test") return null;
      return Math.min(times * 500, 5000);
    },
  });

  client.on("error", (err) => {
    logger.debug({ err: err.message }, "Redis connection notice");
  });

  return client;
}
