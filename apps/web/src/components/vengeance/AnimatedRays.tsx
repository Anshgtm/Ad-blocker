"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface AnimatedRaysProps {
  className?: string;
  children?: ReactNode;
}

/**
 * Subtle dark atmospheric light rays inspired by Vengeance UI's AnimatedRays,
 * tuned to MeshForge's obsidian background and cool slate/emerald/cyan beams.
 */
export function AnimatedRays({ className, children }: AnimatedRaysProps) {
  const stripes = `repeating-linear-gradient(
    100deg,
    rgba(16, 17, 16, 0.92) 0%,
    rgba(16, 17, 16, 0.92) 7%,
    transparent 10%,
    transparent 12%,
    rgba(16, 17, 16, 0.92) 16%
  )`;

  const spectrum = `repeating-linear-gradient(
    100deg,
    rgba(94, 234, 212, 0.22) 10%,
    rgba(96, 165, 250, 0.22) 16%,
    rgba(163, 230, 53, 0.16) 22%,
    rgba(192, 132, 252, 0.18) 28%,
    rgba(94, 234, 212, 0.22) 34%
  )`;

  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div
        className="absolute -inset-x-[15%] -top-[20%] h-[820px]"
        style={{
          backgroundImage: `${stripes}, ${spectrum}`,
          backgroundSize: "300%, 200%",
          backgroundPosition: "50% 50%, 50% 50%",
          filter: "blur(36px) saturate(140%)",
          maskImage: "radial-gradient(ellipse 75% 65% at 50% 18%, black 35%, transparent 78%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 75% 65% at 50% 18%, black 35%, transparent 78%)",
        }}
      >
        <div
          className="animate-aurora-bg absolute inset-0"
          style={{
            backgroundImage: `${stripes}, ${spectrum}`,
            backgroundSize: "200%, 100%",
            mixBlendMode: "screen",
            opacity: 0.42,
          }}
        />
      </div>
      {children}
    </div>
  );
}

export default AnimatedRays;
