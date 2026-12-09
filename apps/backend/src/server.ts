import http from "node:http";
import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { assertProductionEnvSafety, env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { closeGenerationQueue } from "./queues/generationQueue.js";
import { closeSocketServer, initSocketServer } from "./sockets/index.js";
import { startGenerationWorker, stopGenerationWorker } from "./workers/generationWorker.js";

async function bootstrap(): Promise<void> {
  assertProductionEnvSafety(env);

  try {
    await connectDatabase();
  } catch (error) {
    logger.warn(
      { err: error },
      "Initial MongoDB connection failed; starting API in degraded mode until database is available"
    );
  }

  const app = createApp();
  const server = http.createServer(app);
  initSocketServer(server);
  startGenerationWorker();

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "Backend HTTP + Socket.IO server listening");
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "Shutting down backend server");
    await stopGenerationWorker();
    await closeGenerationQueue();
    await closeSocketServer();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

void bootstrap();
