"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/layout/Navbar";
import { GenerationSocketBridge } from "@/components/providers/AppProviders";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { authApi } from "@/lib/api-client";

export function ProtectedAppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isWorkspaceRoute = pathname === "/workspace";

  const { data, isLoading, isError } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => authApi.me(),
    retry: false,
  });

  const isAuthenticated = Boolean(data?.user);

  useEffect(() => {
    if (!isWorkspaceRoute && !isLoading && (isError || !isAuthenticated)) {
      router.replace("/login");
    }
  }, [isWorkspaceRoute, isLoading, isError, isAuthenticated, router]);

  if (isLoading && !isWorkspaceRoute) {
    return (
      <div className="min-h-screen bg-[#101110]">
        <div className="h-14 border-b border-[#2B302B] px-6 flex items-center justify-between">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-8 w-24" />
        </div>
        <div className="mx-auto max-w-[1440px] p-6 space-y-4">
          <Skeleton className="h-8 w-56" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated && !isWorkspaceRoute) {
    return null;
  }

  return (
    <div
      className={
        isWorkspaceRoute
          ? "min-h-screen flex flex-col bg-[#101110] lg:h-screen lg:overflow-hidden"
          : "min-h-screen flex flex-col bg-[#101110]"
      }
    >
      <GenerationSocketBridge enabled={isAuthenticated} />
      <Navbar variant="app" />
      {!isAuthenticated && isWorkspaceRoute && !isLoading && (
        <div className="shrink-0 border-b border-[#2B302B] bg-[#171917] px-4 py-1.5 text-xs text-[#92978F]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
            <span>
              Guest Preview — Inspect sample GLBs and prepare prompts or images. Login with the
              backend running to submit GPU jobs.
            </span>
            <Button asChild size="sm" variant="outline" className="h-7 text-xs">
              <Link href="/login">Login</Link>
            </Button>
          </div>
        </div>
      )}
      <main className="flex-1 flex flex-col min-h-0">{children}</main>
    </div>
  );
}
