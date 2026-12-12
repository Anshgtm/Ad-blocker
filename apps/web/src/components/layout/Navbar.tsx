"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, LogOut, Menu, X } from "lucide-react";
import { LiquidButton } from "@/components/ui/liquid-button";
import { SpotlightNavbar, type NavItem } from "@/components/ui/spotlight-navbar";
import { Button } from "@/components/ui/button";
import { authApi } from "@/lib/api-client";

export function Navbar({ variant = "marketing" }: { variant?: "marketing" | "app" }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);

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

  const navItems = useMemo<NavItem[]>(() => {
    if (variant === "marketing") {
      return [
        { href: "/", label: "Home" },
        { href: "/#studio-dock", label: "Studio" },
        { href: "/#explore", label: "Explore" },
        { href: "/#capabilities", label: "Capabilities" },
        { href: "/docs", label: "Docs" },
      ];
    }

    return [
      { href: "/workspace", label: "Workspace" },
      { href: "/dashboard", label: "Dashboard" },
      { href: "/history", label: "History" },
      { href: "/docs", label: "Docs" },
    ];
  }, [variant]);

  const defaultActiveIndex = useMemo(() => {
    const idx = navItems.findIndex(
      (item) =>
        item.href === pathname ||
        (item.href !== "/" && !item.href.startsWith("/#") && pathname?.startsWith(item.href))
    );
    return idx >= 0 ? idx : 0;
  }, [navItems, pathname]);

  return (
    <header
      className={
        variant === "marketing"
          ? "sticky top-0 z-40 pointer-events-auto bg-black/60 backdrop-blur-md"
          : "sticky top-0 z-40 pointer-events-auto border-b border-[#2B302B] bg-[#08080A]/95 backdrop-blur-sm"
      }
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-[#F5F5F0]">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-[#08080A]">
            <Box className="h-3.5 w-3.5 text-[#F97316]" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-white">MeshForge</span>
        </Link>

        <SpotlightNavbar
          items={navItems}
          defaultActiveIndex={defaultActiveIndex}
          onItemClick={(item) => router.push(item.href)}
          className="hidden md:flex pt-0"
        />

        <div className="hidden md:flex items-center gap-2.5">
          {user ? (
            <>
              <span className="rounded-full border border-white/10 bg-[#121214] px-3 py-1 font-mono text-[11px] text-[#A1A1AA]">
                {user.credits} credits
              </span>
              {variant === "marketing" && (
                <LiquidButton
                  size="sm"
                  variant="dark"
                  onClick={() => router.push("/workspace")}
                >
                  Open Workspace
                </LiquidButton>
              )}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => void handleLogout()}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </Button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="px-3 py-1.5 text-xs font-medium text-[#A1A1AA] hover:text-white transition-colors"
              >
                Login
              </Link>
              <LiquidButton
                size="sm"
                variant="dark"
                onClick={() => router.push("/workspace")}
              >
                Get Started
              </LiquidButton>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="rounded-md border border-white/15 bg-[#121214] p-1.5 text-white cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="bg-[#121214] px-4 py-3 md:hidden space-y-2">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded px-2.5 py-2 text-xs font-medium text-[#A1A1AA] hover:bg-white/5 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-3">
            {user ? (
              <>
                <Button asChild size="sm" variant="secondary" className="flex-1 rounded-full">
                  <Link href="/workspace" onClick={() => setMobileOpen(false)}>
                    Workspace
                  </Link>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setMobileOpen(false);
                    void handleLogout();
                  }}
                >
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Button asChild size="sm" variant="outline" className="flex-1 rounded-full">
                  <Link href="/login" onClick={() => setMobileOpen(false)}>
                    Login
                  </Link>
                </Button>
                <LiquidButton
                  size="sm"
                  variant="dark"
                  className="flex-1"
                  onClick={() => {
                    setMobileOpen(false);
                    router.push("/workspace");
                  }}
                >
                  Get Started
                </LiquidButton>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
