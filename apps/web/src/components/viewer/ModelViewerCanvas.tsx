"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import {
  Box,
  Camera,
  Eye,
  Grid3X3,
  Maximize2,
  Minimize2,
  Move3D,
  Palette,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useViewerStore,
  type CameraPreset,
  type LightingPreset,
  type TransformGizmoMode,
} from "@/stores/viewer-store";

const DynamicViewportInner = dynamic(
  () => import("./ModelViewportInner").then((mod) => mod.ModelViewportInner),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-zinc-950/90 text-xs text-muted-foreground">
        Initializing 3D WebGL viewport...
      </div>
    ),
  }
);

const BACKGROUND_PRESETS = [
  { label: "Charcoal", color: "#0c0c0f" },
  { label: "Obsidian", color: "#050507" },
  { label: "Slate", color: "#18181b" },
  { label: "Studio Grey", color: "#27272a" },
  { label: "Light", color: "#e4e4e7" },
];

interface ModelViewerCanvasProps {
  modelUrl: string | null;
  title?: string;
  isSample?: boolean;
  compact?: boolean;
  statusOverlay?: {
    title: string;
    subtitle: string;
    isLoading?: boolean;
  } | null;
}

export function ModelViewerCanvas({
  modelUrl,
  title,
  isSample = false,
  compact = false,
  statusOverlay = null,
}: ModelViewerCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const {
    wireframe,
    showGrid,
    autoRotate,
    lightingPreset,
    backgroundColor,
    cameraPreset,
    transformMode,
    showLeva,
    setWireframe,
    setShowGrid,
    setAutoRotate,
    setLightingPreset,
    setBackgroundColor,
    setCameraPreset,
    triggerCameraReset,
    setTransformMode,
    setShowLeva,
  } = useViewerStore();

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full flex-col overflow-hidden rounded-lg border border-border bg-[#0c0c0f]"
    >
      {/* Top Viewport Overlay Bar */}
      {!compact && (
        <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-zinc-950/85 px-3 py-2 backdrop-blur-xs">
          <div className="flex items-center gap-2">
            <Box className="h-4 w-4 text-emerald-400" />
            <span className="text-xs font-medium text-zinc-200 truncate max-w-[220px]">
              {title || "3D Viewport"}
            </span>
            {isSample && (
              <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                Sample GLB Preview
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={wireframe ? "default" : "outline"}
              onClick={() => setWireframe(!wireframe)}
              title="Toggle Wireframe"
              className="h-7 px-2 text-xs"
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Wireframe</span>
            </Button>

            <Button
              type="button"
              size="sm"
              variant={showGrid ? "secondary" : "outline"}
              onClick={() => setShowGrid(!showGrid)}
              title="Toggle Ground Grid"
              className="h-7 px-2 text-xs"
            >
              <Grid3X3 className="h-3.5 w-3.5" />
            </Button>

            <Button
              type="button"
              size="sm"
              variant={autoRotate ? "secondary" : "outline"}
              onClick={() => setAutoRotate(!autoRotate)}
              title="Toggle Auto-Rotate"
              className="h-7 px-2 text-xs"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </Button>

            <Select
              value={cameraPreset}
              onValueChange={(val) => setCameraPreset(val as CameraPreset)}
            >
              <SelectTrigger className="h-7 w-[108px] text-xs">
                <Camera className="mr-1 h-3 w-3 text-zinc-400" />
                <SelectValue placeholder="Camera" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="isometric">Isometric</SelectItem>
                <SelectItem value="front">Front</SelectItem>
                <SelectItem value="back">Back</SelectItem>
                <SelectItem value="left">Left</SelectItem>
                <SelectItem value="right">Right</SelectItem>
                <SelectItem value="top">Top</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={lightingPreset}
              onValueChange={(val) => setLightingPreset(val as LightingPreset)}
            >
              <SelectTrigger className="h-7 w-[112px] text-xs">
                <Sun className="mr-1 h-3 w-3 text-zinc-400" />
                <SelectValue placeholder="Light" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="studio">Studio</SelectItem>
                <SelectItem value="warehouse">Warehouse</SelectItem>
                <SelectItem value="sunset">Sunset</SelectItem>
                <SelectItem value="night">Night</SelectItem>
                <SelectItem value="neutral">Neutral</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={transformMode}
              onValueChange={(val) => setTransformMode(val as TransformGizmoMode)}
            >
              <SelectTrigger className="h-7 w-[104px] text-xs">
                <Move3D className="mr-1 h-3 w-3 text-zinc-400" />
                <SelectValue placeholder="Gizmo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="off">Orbit Only</SelectItem>
                <SelectItem value="translate">Move</SelectItem>
                <SelectItem value="rotate">Rotate</SelectItem>
                <SelectItem value="scale">Scale</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center gap-1 rounded-md border border-border bg-zinc-950 px-1.5 py-0.5">
              <Palette className="h-3 w-3 text-zinc-400" />
              {BACKGROUND_PRESETS.map((preset) => (
                <button
                  key={preset.color}
                  type="button"
                  onClick={() => setBackgroundColor(preset.color)}
                  title={preset.label}
                  className="h-3.5 w-3.5 rounded-xs border border-zinc-600 cursor-pointer"
                  style={{ backgroundColor: preset.color }}
                />
              ))}
              <input
                type="color"
                aria-label="Custom background color"
                value={backgroundColor}
                onChange={(e) => setBackgroundColor(e.target.value)}
                className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
              />
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={triggerCameraReset}
              title="Reset Camera"
              className="h-7 px-2 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>

            <Button
              type="button"
              size="sm"
              variant={showLeva ? "secondary" : "outline"}
              onClick={() => setShowLeva(!showLeva)}
              title="Toggle Debug Controls (Leva)"
              className="h-7 px-2 text-xs"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </Button>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void toggleFullscreen()}
              title="Fullscreen"
              className="h-7 px-2 text-xs"
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Main 3D Stage */}
      <div className="relative flex-1 min-h-[340px]">
        {modelUrl ? (
          <DynamicViewportInner
            modelUrl={modelUrl}
            compact={compact}
            onLoadingStateChange={setIsLoadingModel}
            onErrorChange={setLoadError}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-border bg-zinc-900/90">
              <Box className="h-5 w-5 text-emerald-400" />
            </div>
            <p className="mt-4 text-sm font-medium text-zinc-200">
              Ready for 3D Generation
            </p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">
              Enter a prompt or upload an image on the left to generate a textured PBR mesh, or inspect a sample GLB from the studio bar.
            </p>
          </div>
        )}

        {/* Loading Model Indicator */}
        {(isLoadingModel || statusOverlay) && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-zinc-950/75 backdrop-blur-xs">
            <div className="flex flex-col items-center rounded-lg border border-border bg-card px-6 py-4 text-center shadow-lg">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
              <p className="mt-3 text-xs font-medium text-zinc-100">
                {statusOverlay ? statusOverlay.title : "Loading 3D geometry & PBR materials..."}
              </p>
              {statusOverlay?.subtitle && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {statusOverlay.subtitle}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Malformed Model Error */}
        {loadError && (
          <div className="absolute bottom-4 left-4 right-4 z-20 rounded-md border border-red-500/30 bg-red-950/90 px-4 py-3 text-xs text-red-200">
            Unable to parse 3D asset: {loadError}
          </div>
        )}

        {!compact && modelUrl && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded border border-border/80 bg-zinc-950/80 px-2.5 py-1 text-[11px] text-zinc-400">
            Left-drag: Orbit · Right-drag: Pan · Scroll: Zoom
          </div>
        )}
      </div>
    </div>
  );
}
