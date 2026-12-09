"use client";

import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { io, type Socket } from "socket.io-client";
import type { SocketServerToClientEvents } from "@platform/shared-types";
import { SOCKET_BASE_URL } from "@/lib/api-client";

export function GenerationSocketBridge({ enabled }: { enabled: boolean }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;

    const socket: Socket<SocketServerToClientEvents> = io(SOCKET_BASE_URL, {
      withCredentials: true,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
    });

    const invalidateGeneration = (generationId: string) => {
      void queryClient.invalidateQueries({ queryKey: ["generation", generationId] });
      void queryClient.invalidateQueries({ queryKey: ["generations"] });
    };

    socket.on("generation:queued", (payload) => invalidateGeneration(payload.generationId));
    socket.on("generation:started", (payload) => invalidateGeneration(payload.generationId));
    socket.on("generation:progress", (payload) => invalidateGeneration(payload.generationId));
    socket.on("generation:postprocessing", (payload) =>
      invalidateGeneration(payload.generationId)
    );
    socket.on("generation:completed", (payload) => {
      invalidateGeneration(payload.generationId);
      void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    });
    socket.on("generation:failed", (payload) => {
      invalidateGeneration(payload.generationId);
      void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    });

    return () => {
      socket.disconnect();
    };
  }, [enabled, queryClient]);

  return null;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
