"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { animate } from "framer-motion";
import { cn } from "@/lib/utils";

export interface SpotlightNavItem {
  label: string;
  href: string;
  active?: boolean;
}

export interface SpotlightNavbarProps {
  items: SpotlightNavItem[];
  className?: string;
}

/**
 * Vengeance UI SpotlightNavbar adapted for Next.js <Link> & MeshForge's #171917/#A3E635 tokens.
 */
export function SpotlightNavbar({ items, className }: SpotlightNavbarProps) {
  const navRef = useRef<HTMLElement>(null);
  const [hoverX, setHoverX] = useState<number | null>(null);
  const spotlightX = useRef(0);
  const ambienceX = useRef(0);

  const detectedActiveIndex = items.findIndex((item) => item.active);
  const activeIndex = detectedActiveIndex >= 0 ? detectedActiveIndex : 0;

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const handleMouseMove = (event: MouseEvent) => {
      const rect = nav.getBoundingClientRect();
      const x = event.clientX - rect.left;
      setHoverX(x);
      spotlightX.current = x;
      nav.style.setProperty("--spotlight-x", `${x}px`);
    };

    const handleMouseLeave = () => {
      setHoverX(null);
      const activeItem = nav.querySelector<HTMLElement>(`[data-spot-index="${activeIndex}"]`);
      if (!activeItem) return;
      const navRect = nav.getBoundingClientRect();
      const itemRect = activeItem.getBoundingClientRect();
      const targetX = itemRect.left - navRect.left + itemRect.width / 2;

      animate(spotlightX.current, targetX, {
        type: "spring",
        stiffness: 220,
        damping: 24,
        onUpdate: (v) => {
          spotlightX.current = v;
          nav.style.setProperty("--spotlight-x", `${v}px`);
        },
      });
    };

    nav.addEventListener("mousemove", handleMouseMove);
    nav.addEventListener("mouseleave", handleMouseLeave);
    return () => {
      nav.removeEventListener("mousemove", handleMouseMove);
      nav.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [activeIndex]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const activeItem = nav.querySelector<HTMLElement>(`[data-spot-index="${activeIndex}"]`);
    if (!activeItem) return;
    const navRect = nav.getBoundingClientRect();
    const itemRect = activeItem.getBoundingClientRect();
    const targetX = itemRect.left - navRect.left + itemRect.width / 2;

    animate(ambienceX.current, targetX, {
      type: "spring",
      stiffness: 220,
      damping: 24,
      onUpdate: (v) => {
        ambienceX.current = v;
        nav.style.setProperty("--ambience-x", `${v}px`);
      },
    });
  }, [activeIndex, items.length]);

  return (
    <nav
      ref={navRef}
      aria-label="Primary"
      className={cn(
        "relative hidden md:flex h-9 items-center overflow-hidden rounded-full border border-[#2B302B] bg-[#171917]/90 px-1.5",
        className
      )}
    >
      <ul className="relative z-10 flex h-full items-center gap-0.5">
        {items.map((item, idx) => {
          const isCurrent = Boolean(item.active);
          return (
            <li key={item.href} className="relative flex h-full items-center">
              <Link
                href={item.href}
                data-spot-index={idx}
                className={cn(
                  "rounded-full px-3.5 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#A3E635]",
                  isCurrent
                    ? "text-[#F5F5F0]"
                    : "text-[#92978F] hover:text-[#F5F5F0]"
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] transition-opacity duration-200"
        style={{
          opacity: hoverX !== null ? 1 : 0,
          background:
            "radial-gradient(110px circle at var(--spotlight-x, 50%) 100%, rgba(163, 230, 53, 0.14) 0%, transparent 58%)",
        }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 z-[2] h-[2px] w-full"
        style={{
          opacity: detectedActiveIndex >= 0 ? 1 : 0,
          background:
            "radial-gradient(48px circle at var(--ambience-x, 50%) 0%, rgba(163, 230, 53, 0.85) 0%, transparent 100%)",
        }}
      />
    </nav>
  );
}

export default SpotlightNavbar;
