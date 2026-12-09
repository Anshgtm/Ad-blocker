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
      <div className="min-h-screen bg-background">
        <div className="h-14 border-b border-border px-6 flex items-center justify-between">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-8 w-24" />
        </div>
        <div className="mx-auto max-w-7xl p-6 space-y-4">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated && !isWorkspaceRoute) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <GenerationSocketBridge enabled={isAuthenticated} />
      <Navbar variant="app" />
      {!isAuthenticated && isWorkspaceRoute && !isLoading && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
            <span>
              Studio Preview Mode — Enter prompts, test image uploads, and inspect 3D models. Sign in (with backend running) to queue live GPU jobs.
            </span>
            <Button asChild size="sm" variant="outline" className="h-7 text-xs">
              <Link href="/login">Sign In</Link>
            </Button>
          </div>
        </div>
      )}
      <main className="flex-1">{children}</main>
    </div>
  );
}
