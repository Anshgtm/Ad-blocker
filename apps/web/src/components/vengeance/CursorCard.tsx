"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import { cn } from "@/lib/utils";

const noopSubscribe = () => () => {};
const isClient = () => true;
const isServer = () => false;

export interface CursorCardProps {
  children: React.ReactNode;
  title: string;
  meta: string;
  description: string;
  href?: string;
  className?: string;
}

/**
 * Vengeance UI CursorCard adapted cleanly for MeshForge reference links
 * without external image dependencies: renders a crisp metadata card following pointer spring.
 */
export function CursorCard({
  children,
  title,
  meta,
  description,
  href = "/workspace",
  className,
}: CursorCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const mounted = useSyncExternalStore(noopSubscribe, isClient, isServer);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { damping: 28, stiffness: 320 });
  const springY = useSpring(y, { damping: 28, stiffness: 320 });

  const handleMouseMove = (event: React.MouseEvent) => {
    const clampedX = Math.min(Math.max(event.clientX - 128, 12), window.innerWidth - 272);
    const clampedY = Math.min(event.clientY + 18, window.innerHeight - 130);
    x.set(clampedX);
    y.set(clampedY);
  };

  return (
    <>
      <Link
        href={href}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onMouseMove={handleMouseMove}
        className={cn(
          "inline-flex items-center gap-1 rounded px-1 -mx-1 font-medium text-[#F5F5F0] underline decoration-[#2B302B] underline-offset-4 transition-colors hover:border-[#A3E635]/40 hover:text-[#A3E635] hover:decoration-[#A3E635]/60",
          className
        )}
      >
        {children}
      </Link>

      {mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isHovered && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.14, ease: "easeOut" }}
                style={{ x: springX, y: springY }}
                className="pointer-events-none fixed left-0 top-0 z-50 w-[256px] rounded-lg border border-[#2B302B] bg-[#171917] p-3 shadow-2xl"
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#2B302B]">
                  <span className="text-xs font-medium text-[#F5F5F0] truncate">{title}</span>
                  <span className="font-mono text-[10px] text-[#A3E635] shrink-0">{meta}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#92978F]">{description}</p>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}

export default CursorCard;
