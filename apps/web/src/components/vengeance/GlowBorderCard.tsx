"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface GlowBorderCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  borderRadius?: string;
  animationDuration?: number;
  gradientColors?: string[];
  colorPreset?: "lime" | "teal" | "neutral";
  paused?: boolean;
}

const COLOR_PRESETS: Record<NonNullable<GlowBorderCardProps["colorPreset"]>, string[]> = {
  lime: [
    "#A3E635",
    "#22C55E",
    "#2B302B",
    "#2B302B",
    "#5EEAD4",
    "#A3E635",
    "#2B302B",
    "#2B302B",
    "#22C55E",
    "#A3E635",
  ],
  teal: [
    "#5EEAD4",
    "#38BDF8",
    "#2B302B",
    "#2B302B",
    "#A3E635",
    "#5EEAD4",
    "#2B302B",
    "#2B302B",
    "#38BDF8",
    "#5EEAD4",
  ],
  neutral: [
    "#525852",
    "#92978F",
    "#2B302B",
    "#2B302B",
    "#A3E635",
    "#525852",
    "#2B302B",
    "#2B302B",
    "#92978F",
    "#525852",
  ],
};

/**
 * Vengeance UI GlowBorderCard adapted to Restraint & Precision rules:
 * renders an understated 1px animated conic rim instead of heavy ambient blobs.
 */
export const GlowBorderCard = React.forwardRef<HTMLDivElement, GlowBorderCardProps>(
  (
    {
      children,
      className,
      borderRadius = "0.75rem",
      animationDuration = 8,
      gradientColors,
      colorPreset = "lime",
      paused = false,
      style,
      ...props
    },
    ref
  ) => {
    const colors = gradientColors ?? COLOR_PRESETS[colorPreset];
    const colorVars: Record<string, string> = {};
    for (let i = 0; i < 10; i++) {
      colorVars[`--glow-color-${i + 1}`] = colors[i % colors.length] ?? "#2B302B";
    }

    return (
      <div
        ref={ref}
        className={cn(
          "relative overflow-hidden isolate bg-[#171917] border border-[#2B302B]",
          className
        )}
        style={
          {
            borderRadius,
            "--glow-animation-duration": `${animationDuration}s`,
            ...colorVars,
            ...style,
          } as React.CSSProperties
        }
        {...props}
      >
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute -z-10 inset-[-2px] border-[2px] border-solid opacity-45 glow-conic",
            paused && "[animation-play-state:paused]"
          )}
          style={{ filter: "blur(6px)" }}
        />
        <div className="relative z-10 h-full w-full bg-[#171917] rounded-[inherit]">
          {children}
        </div>
      </div>
    );
  }
);

GlowBorderCard.displayName = "GlowBorderCard";

export default GlowBorderCard;
