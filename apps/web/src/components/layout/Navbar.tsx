"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Box,
  Clock,
  FolderKanban,
  Image as ImageIcon,
  Layers,
  LogOut,
  Menu,
  RotateCcw,
  Search,
  Sparkles,
  Type,
  X,
} from "lucide-react";
import { CommandPalette, type CommandItem } from "@/components/arc/CommandPalette";
import { SpotlightNavbar } from "@/components/vengeance/SpotlightNavbar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { authApi } from "@/lib/api-client";
import { SAMPLE_GLB_ASSETS } from "@/lib/sample-catalog";
import { useViewerStore } from "@/stores/viewer-store";
import { useWorkspaceStore } from "@/stores/workspace-store";

export function Navbar({ variant = "marketing" }: { variant?: "marketing" | "app" }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const { wireframe, showGrid, setWireframe, setShowGrid, triggerCameraReset } = useViewerStore();
  const { setMode, setPreviewModel } = useWorkspaceStore();

  const { data: meData } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => authApi.me(),
    retry: false,
    staleTime: 30_000,
  });

  const user = meData?.user ?? null;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } finally {
      queryClient.setQueryData(["auth", "me"], null);
      queryClient.clear();
      router.push("/login");
    }
  };

  const navLinks = useMemo(() => {
    const raw =
      variant === "marketing"
        ? [
            { href: "/#product", label: "Product" },
            { href: "/#explore", label: "Explore" },
            { href: "/#pricing", label: "Pricing" },
            { href: "/docs", label: "Documentation" },
          ]
        : [
            { href: "/workspace", label: "Workspace" },
            { href: "/dashboard", label: "Dashboard" },
            { href: "/history", label: "History" },
            { href: "/docs", label: "Docs" },
          ];

    return raw.map((item) => ({
      ...item,
      active:
        item.href === pathname ||
        (item.href !== "/" && !item.href.startsWith("/#") && pathname?.startsWith(item.href)),
    }));
  }, [variant, pathname]);

  const commandItems = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: "nav-workspace",
        label: "Open 3D Workspace",
        description: "Launch interactive generator & viewport",
        group: "Navigation",
        keywords: ["studio", "create", "3d"],
        icon: <Sparkles className="h-4 w-4" />,
        shortcut: "G W",
      },
      {
        id: "nav-dashboard",
        label: "Go to Dashboard",
        description: "Projects, credits & recent activity",
        group: "Navigation",
        keywords: ["overview", "home", "projects"],
        icon: <FolderKanban className="h-4 w-4" />,
        shortcut: "G D",
      },
      {
        id: "nav-history",
        label: "View Generation History",
        description: "Filter completed & queued GLB jobs",
        group: "Navigation",
        keywords: ["jobs", "models", "archive"],
        icon: <Clock className="h-4 w-4" />,
      },
      {
        id: "nav-docs",
        label: "Read Architecture & API Docs",
        description: "TRELLIS.2, Hunyuan3D 2.1, TripoSR guides",
        group: "Navigation",
        keywords: ["api", "documentation", "cuda"],
        icon: <BookOpen className="h-4 w-4" />,
      },
      {
        id: "mode-text",
        label: "Switch to Text-to-3D Mode",
        description: "Open Workspace with prompt synthesis",
        group: "Pipeline Mode",
        keywords: ["prompt", "flux", "trellis"],
        icon: <Type className="h-4 w-4" />,
      },
      {
        id: "mode-image",
        label: "Switch to Image-to-3D Mode",
        description: "Upload PNG/JPG/WEBP for reconstruction",
        group: "Pipeline Mode",
        keywords: ["upload", "photo", "rembg"],
        icon: <ImageIcon className="h-4 w-4" />,
      },
      {
        id: "viewer-wireframe",
        label: wireframe ? "Disable Wireframe Overlay" : "Enable Wireframe Overlay",
        description: "Inspect polygon topology in viewport",
        group: "Viewport",
        keywords: ["mesh", "topology", "triangles"],
        icon: <Layers className="h-4 w-4" />,
      },
      {
        id: "viewer-grid",
        label: showGrid ? "Hide Floor Grid" : "Show Floor Grid",
        description: "Toggle ground reference grid",
        group: "Viewport",
        keywords: ["grid", "plane"],
        icon: <Box className="h-4 w-4" />,
      },
      {
        id: "viewer-reset",
        label: "Reset Camera View",
        description: "Re-center 3D model in OrbitControls",
        group: "Viewport",
        keywords: ["orbit", "camera", "fit"],
        icon: <RotateCcw className="h-4 w-4" />,
      },
      ...SAMPLE_GLB_ASSETS.map((sample) => ({
        id: `sample-${sample.id}`,
        label: `Load ${sample.title}`,
        description: `${sample.category} · ${sample.polygonsEstimate.toLocaleString()} tris (Sample GLB)`,
        group: "Sample GLB Assets",
        keywords: ["glb", sample.category.toLowerCase()],
        icon: <Box className="h-4 w-4" />,
      })),
    ];
    return base;
  }, [wireframe, showGrid]);

  const handleSelectCommand = useCallback(
    (item: CommandItem) => {
      setCommandOpen(false);
      if (item.id === "nav-workspace") router.push("/workspace");
      else if (item.id === "nav-dashboard") router.push("/dashboard");
      else if (item.id === "nav-history") router.push("/history");
      else if (item.id === "nav-docs") router.push("/docs");
      else if (item.id === "mode-text") {
        setMode("text-to-3d");
        router.push("/workspace");
      } else if (item.id === "mode-image") {
        setMode("image-to-3d");
        router.push("/workspace");
      } else if (item.id === "viewer-wireframe") {
        setWireframe(!wireframe);
      } else if (item.id === "viewer-grid") {
        setShowGrid(!showGrid);
      } else if (item.id === "viewer-reset") {
        triggerCameraReset();
      } else if (item.id.startsWith("sample-")) {
        const sample = SAMPLE_GLB_ASSETS.find((s) => `sample-${s.id}` === item.id);
        if (sample) {
          setPreviewModel({ url: sample.glbUrl, title: sample.title, isSample: true });
          router.push(`/workspace?sample=${sample.id}`);
        }
      }
    },
    [
      router,
      setMode,
      setPreviewModel,
      setShowGrid,
      setWireframe,
      showGrid,
      triggerCameraReset,
      wireframe,
    ]
  );

  return (
    <>
      <header
        className={
          variant === "marketing"
            ? "sticky top-0 z-40 border-b border-white/10 bg-[#0B0B0C]/85 backdrop-blur-md"
            : "sticky top-0 z-40 border-b border-[#2B302B] bg-[#101110]/95 backdrop-blur-sm"
        }
      >
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 text-[#F5F5F0]">
              <div className="flex h-7 w-7 items-center justify-center rounded border border-[#2B302B] bg-[#171917]">
                <Box className="h-3.5 w-3.5 text-[#A3E635]" />
              </div>
              <span className="text-sm font-semibold tracking-tight">MeshForge</span>
            </Link>

            <SpotlightNavbar items={navLinks} />
          </div>

          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
              className="inline-flex h-8 items-center gap-2 rounded-md border border-[#2B302B] bg-[#171917] px-2.5 text-xs text-[#92978F] transition-colors hover:border-[#3c433c] hover:text-[#F5F5F0] cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick Search</span>
              <kbd className="rounded border border-[#2B302B] bg-[#101110] px-1.5 py-0.5 font-mono text-[10px] text-[#71776F]">
                Ctrl+K
              </kbd>
            </button>

            {user ? (
              <>
                <span className="rounded border border-[#2B302B] bg-[#171917] px-2.5 py-1 font-mono text-[11px] text-[#92978F]">
                  {user.credits} credits
                </span>
                {variant === "marketing" && (
                  <Button asChild size="sm" variant="secondary">
                    <Link href="/workspace">Open Workspace</Link>
                  </Button>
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
                  className="px-3 py-1.5 text-xs font-medium text-[#92978F] hover:text-[#F5F5F0] transition-colors"
                >
                  Login
                </Link>
                <Button
                  asChild
                  size="sm"
                  className={
                    variant === "marketing"
                      ? "rounded-full bg-white text-[#0B0B0C] hover:bg-neutral-200 px-4"
                      : undefined
                  }
                >
                  <Link href="/workspace">Get Started</Link>
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open search palette"
              className="rounded border border-[#2B302B] bg-[#171917] p-1.5 text-[#92978F] hover:text-[#F5F5F0] cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="rounded border border-[#2B302B] bg-[#171917] p-1.5 text-[#F5F5F0] cursor-pointer"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-[#2B302B] bg-[#171917] px-4 py-3 md:hidden space-y-2">
            <div className="flex flex-col gap-1">
              {navLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded px-2.5 py-2 text-xs font-medium text-[#92978F] hover:bg-[#222622] hover:text-[#F5F5F0]"
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="flex items-center gap-2 border-t border-[#2B302B] pt-3">
              {user ? (
                <>
                  <Button asChild size="sm" variant="secondary" className="flex-1">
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
                  <Button asChild size="sm" variant="outline" className="flex-1">
                    <Link href="/login" onClick={() => setMobileOpen(false)}>
                      Login
                    </Link>
                  </Button>
                  <Button asChild size="sm" className="flex-1">
                    <Link href="/workspace" onClick={() => setMobileOpen(false)}>
                      Get Started
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <Dialog open={commandOpen} onOpenChange={setCommandOpen}>
        <DialogContent className="p-0 border-0 bg-transparent shadow-none max-w-xl">
          <DialogTitle className="sr-only">MeshForge Command Palette</DialogTitle>
          <CommandPalette
            items={commandItems}
            onSelect={handleSelectCommand}
            onClose={() => setCommandOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
