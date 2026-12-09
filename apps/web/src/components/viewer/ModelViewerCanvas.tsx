"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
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
import { EmptyState, ErrorState, LoadingState } from "@/components/common/States";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip } from "@/components/ui/tooltip";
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
      <div className="flex h-full w-full items-center justify-center bg-[#101110] text-xs text-[#92978F]">
        Initializing WebGL viewport...
      </div>
    ),
  }
);

const BACKGROUND_PRESETS = [
  { label: "Obsidian (#101110)", color: "#101110" },
  { label: "Charcoal (#171917)", color: "#171917" },
  { label: "Graphite (#222622)", color: "#222622" },
  { label: "Light Studio (#E8EAE6)", color: "#e8eae6" },
];

export interface ModelViewerProps {
  modelUrl: string | null;
  title?: string;
  isSample?: boolean;
  compact?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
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
  emptyTitle = "No 3D model loaded",
  emptyDescription = "Enter a prompt or upload an image in the generation panel, or load a sample GLB asset.",
  statusOverlay = null,
}: ModelViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!modelUrl) {
      setIsLoadingModel(false);
      setLoadError(null);
    }
  }, [modelUrl]);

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
      className="relative flex h-full w-full flex-col overflow-hidden bg-[#101110]"
    >
      {!compact && (
        <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#2B302B] bg-[#171917] px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <Box className="h-3.5 w-3.5 text-[#A3E635] shrink-0" />
            <span className="text-xs font-medium text-[#F5F5F0] truncate max-w-[200px]">
              {title || "Viewport"}
            </span>
            {isSample && (
              <span className="rounded border border-[#2B302B] bg-[#1C1F1C] px-1.5 py-0.5 font-mono text-[10px] text-[#92978F]">
                Sample GLB
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Tooltip label="Wireframe overlay">
              <Button
                type="button"
                size="sm"
                variant={wireframe ? "default" : "outline"}
                onClick={() => setWireframe(!wireframe)}
                aria-label="Toggle Wireframe"
                className="h-7 px-2 text-xs"
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Wireframe</span>
              </Button>
            </Tooltip>

            <Tooltip label="Toggle ground grid">
              <Button
                type="button"
                size="sm"
                variant={showGrid ? "secondary" : "outline"}
                onClick={() => setShowGrid(!showGrid)}
                aria-label="Toggle Grid"
                className="h-7 px-2 text-xs"
              >
                <Grid3X3 className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>

            <Tooltip label="Auto-rotate">
              <Button
                type="button"
                size="sm"
                variant={autoRotate ? "secondary" : "outline"}
                onClick={() => setAutoRotate(!autoRotate)}
                aria-label="Toggle Auto-Rotate"
                className="h-7 px-2 text-xs"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>

            <Select
              value={cameraPreset}
              onValueChange={(val) => setCameraPreset(val as CameraPreset)}
            >
              <SelectTrigger className="h-7 w-[116px] whitespace-nowrap text-xs" aria-label="Camera angle">
                <Camera className="mr-1 h-3 w-3 shrink-0 text-[#92978F]" />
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
              <SelectTrigger className="h-7 w-[118px] whitespace-nowrap text-xs" aria-label="Lighting preset">
                <Sun className="mr-1 h-3 w-3 shrink-0 text-[#92978F]" />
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
              <SelectTrigger className="h-7 w-[118px] whitespace-nowrap text-xs" aria-label="Transform gizmo">
                <Move3D className="mr-1 h-3 w-3 shrink-0 text-[#92978F]" />
                <SelectValue placeholder="Gizmo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="off">Orbit Only</SelectItem>
                <SelectItem value="translate">Move</SelectItem>
                <SelectItem value="rotate">Rotate</SelectItem>
                <SelectItem value="scale">Scale</SelectItem>
              </SelectContent>
            </Select>

            <div className="hidden xl:flex items-center gap-1 rounded-md border border-[#2B302B] bg-[#101110] px-1.5 py-0.5">
              <Palette className="h-3 w-3 text-[#92978F]" />
              {BACKGROUND_PRESETS.map((preset) => (
                <button
                  key={preset.color}
                  type="button"
                  onClick={() => setBackgroundColor(preset.color)}
                  title={preset.label}
                  className="h-3.5 w-3.5 rounded-xs border border-[#2B302B] cursor-pointer"
                  style={{ backgroundColor: preset.color }}
                />
              ))}
              <input
                type="color"
                aria-label="Custom viewport background color"
                value={backgroundColor}
                onChange={(e) => setBackgroundColor(e.target.value)}
                className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
              />
            </div>

            <Tooltip label="Reset camera">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={triggerCameraReset}
                aria-label="Reset Camera"
                className="h-7 px-2 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>

            <Tooltip label="Debug panel">
              <Button
                type="button"
                size="sm"
                variant={showLeva ? "secondary" : "outline"}
                onClick={() => setShowLeva(!showLeva)}
                aria-label="Toggle Debug Controls"
                className="h-7 px-2 text-xs"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>

            <Tooltip label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void toggleFullscreen()}
                aria-label="Toggle Fullscreen"
                className="h-7 px-2 text-xs"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </Button>
            </Tooltip>
          </div>
        </div>
      )}

      <div className="relative flex flex-1 min-h-[320px] flex-col">
        {modelUrl ? (
          <DynamicViewportInner
            modelUrl={modelUrl}
            compact={compact}
            onLoadingStateChange={setIsLoadingModel}
            onErrorChange={setLoadError}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center p-6">
            <EmptyState
              title={emptyTitle}
              description={emptyDescription}
              className="border-0 bg-transparent"
            />
          </div>
        )}

        {(isLoadingModel || statusOverlay) && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#101110]/75">
            <LoadingState
              label={statusOverlay ? statusOverlay.title : "Loading 3D geometry"}
              sublabel={statusOverlay?.subtitle || "Parsing GLB buffers & PBR materials"}
              className="bg-[#171917] px-6 py-4 shadow-md"
            />
          </div>
        )}

        {loadError && (
          <div className="absolute bottom-4 left-4 right-4 z-20">
            <ErrorState title="3D Parse Error" message={loadError} />
          </div>
        )}

        {!compact && modelUrl && !isLoadingModel && (
          <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded border border-[#2B302B] bg-[#171917]/90 px-2.5 py-1 font-mono text-[10px] text-[#92978F]">
            LMB: Orbit · RMB: Pan · Wheel: Zoom
          </div>
        )}
      </div>
    </div>
  );
}

export const ModelViewer = ModelViewerCanvas;
