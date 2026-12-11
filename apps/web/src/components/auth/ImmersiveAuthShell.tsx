"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Box } from "lucide-react";

interface ImmersiveAuthShellProps {
  topRightPrompt: string;
  topRightLinkLabel: string;
  topRightHref: string;
  children: ReactNode;
}

/**
 * Full-bleed immersive authentication shell modeled on Arc UI's login-immersive block,
 * using an offline SVG alpine ridge atmosphere + dark translucent card.
 */
export function ImmersiveAuthShell({
  topRightPrompt,
  topRightLinkLabel,
  topRightHref,
  children,
}: ImmersiveAuthShellProps) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0E0F0E] text-[#F5F5F0] flex flex-col justify-between">
      {/* Immersive atmospheric ridge backdrop (zero external image network dependency) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 90% 60% at 50% 18%, rgba(168, 128, 86, 0.24) 0%, rgba(44, 42, 38, 0.35) 45%, #0D0E0D 100%)",
          }}
        />
        <svg
          viewBox="0 0 1440 900"
          preserveAspectRatio="xMidYMax slice"
          className="absolute inset-0 h-full w-full opacity-75"
        >
          <path
            d="M0 620 L180 510 L330 575 L520 430 L710 540 L920 415 L1120 530 L1300 455 L1440 520 L1440 900 L0 900 Z"
            fill="#191B18"
            opacity="0.7"
          />
          <path
            d="M0 700 L210 595 L410 660 L630 525 L840 645 L1040 545 L1260 635 L1440 580 L1440 900 L0 900 Z"
            fill="#141614"
            opacity="0.88"
          />
          <path
            d="M0 780 L280 695 L530 760 L790 665 L1080 755 L1310 700 L1440 735 L1440 900 L0 900 Z"
            fill="#101110"
          />
        </svg>
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at center, transparent 30%, rgba(10, 11, 10, 0.72) 100%)",
          }}
        />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10">
        <Link href="/" className="flex items-center gap-2.5 text-[#F5F5F0]">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-[#171917]/80 backdrop-blur-sm">
            <Box className="h-3.5 w-3.5 text-[#A3E635]" />
          </div>
          <span className="text-sm font-semibold tracking-tight">MeshForge</span>
        </Link>

        <div className="text-xs text-[#92978F]">
          <span>{topRightPrompt} </span>
          <Link
            href={topRightHref}
            className="font-medium text-[#F5F5F0] hover:text-[#A3E635] transition-colors"
          >
            {topRightLinkLabel}
          </Link>
        </div>
      </header>

      {/* Centered Card */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-[400px] rounded-2xl border border-white/12 bg-[#161816]/88 p-7 shadow-[0_28px_80px_-20px_rgba(0,0,0,0.85)] backdrop-blur-md">
          {children}
        </div>
      </main>

      {/* Bottom Right Legal */}
      <footer className="relative z-10 flex items-center justify-end gap-5 px-6 py-5 text-xs text-[#92978F] sm:px-10">
        <Link href="/docs" className="hover:text-[#F5F5F0] transition-colors">
          Terms
        </Link>
        <Link href="/docs" className="hover:text-[#F5F5F0] transition-colors">
          Privacy
        </Link>
      </footer>
    </div>
  );
}
