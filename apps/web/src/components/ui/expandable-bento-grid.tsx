"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, X } from "lucide-react";
import { useOutsideClick } from "@/hooks/use-outside-click";
import { cn } from "@/lib/utils";

export interface BentoGridItem {
  id: string | number;
  title: string;
  subtitle?: string;
  description?: string;
  content: React.ReactNode;
  icon?: React.ReactNode;
  href?: string;
  ctaLabel?: string;
  accentClassName?: string;
  className?: string;
}

export interface BentoGridProps {
  items: BentoGridItem[];
  className?: string;
}

export default function ExpandableBentoGrid({ items, className }: BentoGridProps) {
  const [active, setActive] = useState<BentoGridItem | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActive(null);
      }
    }

    if (active) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "auto";
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "auto";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [active]);

  useOutsideClick(ref, () => setActive(null));

  return (
    <>
      <AnimatePresence>
        {active && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[10000] h-full w-full bg-black/75 backdrop-blur-sm"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {active ? (
          <div className="fixed inset-0 z-[10001] grid place-items-center p-4">
            <motion.div
              layoutId={`card-${active.id}-${id}`}
              ref={ref}
              role="dialog"
              aria-modal="true"
              aria-label={active.title}
              className="relative flex w-full max-w-[540px] max-h-[88vh] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#09090C] shadow-[0_24px_80px_rgba(0,0,0,0.9)]"
            >
              <button
                type="button"
                aria-label="Close details"
                onClick={() => setActive(null)}
                className="absolute right-3.5 top-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/70 text-white transition-colors hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>

              <motion.div layoutId={`image-${active.id}-${id}`}>
                <div
                  className={cn(
                    "flex h-44 w-full items-center justify-center border-b border-white/10 bg-[#050507]",
                    active.accentClassName
                  )}
                >
                  {active.icon ? (
                    <div className="scale-[2.2]">{active.icon}</div>
                  ) : (
                    <div className="h-full w-full bg-white/5" />
                  )}
                </div>
              </motion.div>

              <div className="flex flex-col overflow-hidden">
                <div className="flex items-start justify-between gap-4 p-5 pb-3">
                  <div className="space-y-1">
                    <motion.h3
                      layoutId={`title-${active.id}-${id}`}
                      className="text-base font-semibold text-white"
                    >
                      {active.title}
                    </motion.h3>
                    {active.description && (
                      <motion.p
                        layoutId={`description-${active.id}-${id}`}
                        className="text-sm text-[#A1A1AA] text-balance"
                      >
                        {active.description}
                      </motion.p>
                    )}
                  </div>

                  {active.href && (
                    <Link
                      href={active.href}
                      onClick={() => setActive(null)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#0B0B0C] transition-colors hover:bg-neutral-200"
                    >
                      <span>{active.ctaLabel ?? "Open"}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                <div className="overflow-y-auto px-5 pb-6 pt-2">
                  <motion.div
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex flex-col items-start gap-3 text-xs leading-relaxed text-[#A1A1AA] md:text-sm"
                  >
                    {active.content}
                  </motion.div>
                </div>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>

      <ul
        className={cn(
          "mx-auto grid w-full max-w-[1440px] grid-cols-1 items-stretch gap-4 md:grid-cols-2 lg:grid-cols-3",
          className
        )}
      >
        {items.map((item) => (
          <motion.li
            layoutId={`card-${item.id}-${id}`}
            key={item.id}
            onClick={() => setActive(item)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setActive(item);
              }
            }}
            className={cn(
              "group flex cursor-pointer flex-col justify-between rounded-xl border border-white/10 bg-[#070709]/90 p-4 backdrop-blur-sm transition-colors hover:border-white/25 hover:bg-[#0D0D11]",
              item.className
            )}
          >
            <div className="flex items-center gap-3.5">
              <motion.div layoutId={`image-${item.id}-${id}`} className="shrink-0">
                <div
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-lg border border-white/10 bg-[#040406]",
                    item.accentClassName
                  )}
                >
                  {item.icon}
                </div>
              </motion.div>

              <div className="min-w-0 flex-1 text-left">
                <motion.h3
                  layoutId={`title-${item.id}-${id}`}
                  className="truncate text-sm font-semibold text-white"
                >
                  {item.title}
                </motion.h3>
                {item.subtitle && (
                  <motion.p
                    layoutId={`description-${item.id}-${id}`}
                    className="mt-0.5 line-clamp-2 text-xs text-[#A1A1AA]"
                  >
                    {item.subtitle}
                  </motion.p>
                )}
              </div>

              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#71717A] transition-colors group-hover:text-white" />
            </div>
          </motion.li>
        ))}
      </ul>
    </>
  );
}
