"use client";

import React, { useMemo, useSyncExternalStore, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

const TILE_PALETTE = [
  { bg: "rgba(249, 115, 22, 0.34)", border: "rgba(249, 115, 22, 0.6)", ambientBg: "rgba(249, 115, 22, 0.055)", ambientBorder: "rgba(249, 115, 22, 0.16)" },
  { bg: "rgba(99, 102, 241, 0.34)", border: "rgba(99, 102, 241, 0.6)", ambientBg: "rgba(99, 102, 241, 0.055)", ambientBorder: "rgba(99, 102, 241, 0.16)" },
  { bg: "rgba(34, 211, 238, 0.32)", border: "rgba(34, 211, 238, 0.58)", ambientBg: "rgba(34, 211, 238, 0.05)", ambientBorder: "rgba(34, 211, 238, 0.15)" },
  { bg: "rgba(16, 185, 129, 0.32)", border: "rgba(16, 185, 129, 0.58)", ambientBg: "rgba(16, 185, 129, 0.05)", ambientBorder: "rgba(16, 185, 129, 0.15)" },
  { bg: "rgba(236, 72, 153, 0.32)", border: "rgba(236, 72, 153, 0.58)", ambientBg: "rgba(236, 72, 153, 0.05)", ambientBorder: "rgba(236, 72, 153, 0.15)" },
  { bg: "rgba(168, 85, 247, 0.34)", border: "rgba(168, 85, 247, 0.6)", ambientBg: "rgba(168, 85, 247, 0.055)", ambientBorder: "rgba(168, 85, 247, 0.16)" },
  { bg: "rgba(245, 158, 11, 0.32)", border: "rgba(245, 158, 11, 0.58)", ambientBg: "rgba(245, 158, 11, 0.05)", ambientBorder: "rgba(245, 158, 11, 0.15)" },
  { bg: "rgba(59, 130, 246, 0.34)", border: "rgba(59, 130, 246, 0.6)", ambientBg: "rgba(59, 130, 246, 0.055)", ambientBorder: "rgba(59, 130, 246, 0.16)" },
] as const;

interface PerspectiveGridProps {
  /** Additional CSS classes for the grid container */
  className?: string;
  /** Number of tiles per row/column (default: 22) */
  gridSize?: number;
  /** Whether to show the gradient overlay (default: true) */
  showOverlay?: boolean;
  /** Fade radius percentage for the gradient overlay (default: 80) */
  fadeRadius?: number;
}

export function PerspectiveGrid({
  className,
  gridSize = 22,
  showOverlay = true,
  fadeRadius = 80,
}: PerspectiveGridProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  // Memoize tiles with deterministic multi-color assignments
  const tiles = useMemo(
    () =>
      Array.from({ length: gridSize * gridSize }, (_, i) => {
        const row = Math.floor(i / gridSize);
        const col = i % gridSize;
        const colorIndex = (col * 5 + row * 3 + (col ^ row)) % TILE_PALETTE.length;
        const palette = TILE_PALETTE[colorIndex]!;
        const isAmbient = (col * 17 + row * 31) % 13 === 0;
        return {
          palette,
          isAmbient,
        };
      }),
    [gridSize]
  );

  return (
    <div
      className={cn(
        "relative w-full h-full overflow-hidden bg-black",
        "[--fade-stop:#000000]",
        className
      )}
      style={{
        perspective: "2000px",
        transformStyle: "preserve-3d",
      }}
    >
      <div
        className="absolute w-[80rem] aspect-square grid origin-center"
        style={{
          left: "50%",
          top: "50%",
          transform:
            "translate(-50%, -50%) rotateX(30deg) rotateY(-5deg) rotateZ(20deg) scale(2)",
          transformStyle: "preserve-3d",
          gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
          gridTemplateRows: `repeat(${gridSize}, 1fr)`,
        }}
      >
        {mounted &&
          tiles.map(({ palette, isAmbient }, i) => (
            <div
              key={i}
              className="tile min-h-[1px] min-w-[1px] border transition-colors duration-[1500ms] hover:duration-0"
              style={
                {
                  "--tile-bg": isAmbient ? palette.ambientBg : "transparent",
                  "--tile-border": isAmbient
                    ? palette.ambientBorder
                    : "rgba(255, 255, 255, 0.04)",
                  "--tile-hover-bg": palette.bg,
                  "--tile-hover-border": palette.border,
                } as CSSProperties
              }
            />
          ))}
      </div>

      {/* Deep black radial vignette overlay */}
      {showOverlay && (
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background: `radial-gradient(circle, transparent 22%, var(--fade-stop) ${fadeRadius}%)`,
          }}
        />
      )}
    </div>
  );
}

export default PerspectiveGrid;
