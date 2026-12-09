"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, Coins, History, LayoutDashboard, LogOut, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { authApi } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export function Navbar({ variant = "marketing" }: { variant?: "marketing" | "app" }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: meData } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => authApi.me(),
    retry: false,
    staleTime: 30_000,
  });

  const user = meData?.user ?? null;

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } finally {
      queryClient.setQueryData(["auth", "me"], null);
      queryClient.clear();
      router.push("/login");
    }
  };

  const appLinks = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/workspace", label: "Studio", icon: Sparkles },
    { href: "/history", label: "History", icon: History },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-zinc-950/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md border border-emerald-500/40 bg-emerald-500/10">
              <Box className="h-4 w-4 text-emerald-400" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-zinc-100">
              MeshForge AI
            </span>
          </Link>

          {variant === "marketing" ? (
            <nav className="hidden md:flex items-center gap-5 text-xs text-zinc-400">
              <a href="#modes" className="hover:text-zinc-100 transition-colors">
                Modes
              </a>
              <a href="#examples" className="hover:text-zinc-100 transition-colors">
                Examples
              </a>
              <a href="#how-it-works" className="hover:text-zinc-100 transition-colors">
                Pipeline
              </a>
              <a href="#technology" className="hover:text-zinc-100 transition-colors">
                Technology
              </a>
              <a href="#pricing" className="hover:text-zinc-100 transition-colors">
                Pricing
              </a>
              <a href="#faq" className="hover:text-zinc-100 transition-colors">
                FAQ
              </a>
            </nav>
          ) : (
            <nav className="flex items-center gap-1">
              {appLinks.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname?.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "bg-zinc-800 text-zinc-100"
                        : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              <Badge variant="outline" className="hidden sm:inline-flex gap-1.5 py-1">
                <Coins className="h-3 w-3 text-emerald-400" />
                <span>{user.credits} credits</span>
              </Badge>
              {variant === "marketing" && (
                <Button asChild size="sm" variant="secondary">
                  <Link href="/workspace">Open Studio</Link>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => void handleLogout()}
                className="text-zinc-400 hover:text-zinc-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            </>
          ) : (
            <>
              <Button asChild size="sm" variant="ghost">
                <Link href="/login">Sign In</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">Get Started</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
