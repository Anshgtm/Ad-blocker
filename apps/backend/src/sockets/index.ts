import type { Server as HttpServer } from "node:http";
import { Server as SocketIOServer } from "socket.io";
import type { SocketServerToClientEvents } from "@platform/shared-types";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AUTH_COOKIE_NAME, verifyAuthToken } from "../services/authService.js";

let ioInstance: SocketIOServer<Record<string, never>, SocketServerToClientEvents> | null = null;

function parseCookieHeader(rawCookie: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!rawCookie) return out;
  for (const part of rawCookie.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = decodeURIComponent(part.slice(eq + 1).trim());
    out[key] = val;
  }
  return out;
}

export function initSocketServer(
  httpServer: HttpServer
): SocketIOServer<Record<string, never>, SocketServerToClientEvents> {
  ioInstance = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN.split(",").map((item) => item.trim()),
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    try {
      const cookies = parseCookieHeader(socket.handshake.headers.cookie);
      const authToken =
        cookies[AUTH_COOKIE_NAME] ||
        (typeof socket.handshake.auth?.token === "string" ? socket.handshake.auth.token : null);

      if (!authToken) {
        next(new Error("Authentication required for Socket.IO connection"));
        return;
      }

      const user = verifyAuthToken(authToken);
      socket.data.userId = user.id;
      next();
    } catch {
      next(new Error("Invalid authentication token"));
    }
  });

  ioInstance.on("connection", (socket) => {
    const userId = socket.data.userId as string | undefined;
    if (userId) {
      const room = `user:${userId}`;
      void socket.join(room);
      logger.debug({ userId, socketId: socket.id }, "Socket connected to user room");
    }

    socket.on("disconnect", (reason) => {
      logger.debug({ userId, socketId: socket.id, reason }, "Socket disconnected");
    });
  });

  return ioInstance;
}

export function emitToUser<E extends keyof SocketServerToClientEvents>(
  userId: string,
  event: E,
  payload: Parameters<SocketServerToClientEvents[E]>[0]
): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${userId}`).emit(event, ...( [payload] as Parameters<SocketServerToClientEvents[E]> ));
}

export async function closeSocketServer(): Promise<void> {
  if (!ioInstance) return;
  await new Promise<void>((resolve) => {
    ioInstance?.close(() => resolve());
  });
  ioInstance = null;
}
