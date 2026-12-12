"use client";

import * as React from "react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Box, Download } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TeamRevealItem {
  id: string;
  name: string;
  role: string;
  expertise: string;
  meta?: string;
  href?: string;
  downloadUrl?: string;
  accent?: string;
  icon?: React.ReactNode;
}

export interface TeamRevealGridProps
  extends Omit<React.ComponentPropsWithoutRef<"section">, "title"> {
  eyebrow?: string;
  title?: string;
  description?: string;
  items: readonly TeamRevealItem[];
  activeId?: string | null;
  defaultActiveId?: string | null;
  onActiveChange?: (id: string | null) => void;
  autoPlay?: boolean;
  rotationInterval?: number;
  footerAction?: React.ReactNode;
}

function AssetStage({
  item,
  active,
}: {
  item: TeamRevealItem;
  active: boolean;
}) {
  const style = {
    "--team-accent": item.accent ?? "#F97316",
  } as React.CSSProperties;

  return (
    <div
      style={style}
      className={cn(
        "relative h-full overflow-hidden rounded-[0.95rem] bg-[#0B0D0C] transition-colors duration-500",
        active && "bg-[color-mix(in_srgb,var(--team-accent)_14%,#080908)]"
      )}
    >
      {/* Vengeance UI Radial Accent Wash */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-0 opacity-50 transition-opacity duration-500",
          active && "opacity-100"
        )}
        style={{
          background:
            "radial-gradient(circle at 68% 22%, color-mix(in srgb, var(--team-accent) 34%, transparent), transparent 42%), radial-gradient(circle at 22% 82%, color-mix(in srgb, var(--team-accent) 16%, transparent), transparent 48%)",
        }}
      />

      {/* Subtle architectural perspective dot grid */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "radial-gradient(circle at center, rgba(255,255,255,0.45) 0.75px, transparent 0.85px)",
          backgroundSize: "14px 14px",
        }}
      />

      {/* Emblem / Geometry focal badge */}
      <div className="relative z-10 flex h-full flex-col items-center justify-center pb-4">
        <div
          className={cn(
            "flex h-14 w-14 items-center justify-center rounded-2xl border transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
            active
              ? "scale-110 -translate-y-2 border-[color-mix(in_srgb,var(--team-accent)_55%,transparent)] bg-[color-mix(in_srgb,var(--team-accent)_18%,#0B0D0C)] text-white shadow-[0_0_28px_-6px_var(--team-accent)]"
              : "scale-100 border-white/10 bg-[#141615] text-[#71776F]"
          )}
        >
          {item.icon ?? <Box className="h-6 w-6" />}
        </div>
        {item.meta && (
          <span
            className={cn(
              "mt-2.5 font-mono text-[10px] uppercase tracking-wider transition-colors duration-300",
              active ? "text-white/85" : "text-[#71776F]"
            )}
          >
            {item.meta}
          </span>
        )}
      </div>

      {/* Bottom dark gradient scrim for revealed copy */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/90 via-black/45 to-transparent transition-opacity duration-500",
          active ? "opacity-100" : "opacity-0"
        )}
      />
    </div>
  );
}

/**
 * Vengeance UI TeamRevealGrid adapted for MeshForge's Interactive GLB Showcase.
 */
export function TeamRevealGrid({
  eyebrow = "Sample Showcase",
  title = "Interactive GLB Showcase",
  description = "Hover or select any sample GLB asset to inspect PBR shading details, load it in the studio above, or download the mesh.",
  items,
  activeId,
  defaultActiveId,
  onActiveChange,
  autoPlay = true,
  rotationInterval = 3400,
  footerAction,
  className,
  ...props
}: TeamRevealGridProps) {
  const firstId = items[0]?.id ?? null;
  const [internalActiveId, setInternalActiveId] = useState<string | null>(
    defaultActiveId === undefined ? firstId : defaultActiveId
  );
  const [interacting, setInteracting] = useState(false);
  const isControlled = activeId !== undefined;

  const itemIds = useMemo(() => new Set(items.map((item) => item.id)), [items]);
  const requestedActiveId = isControlled ? activeId : internalActiveId;
  const resolvedActiveId =
    requestedActiveId && itemIds.has(requestedActiveId) ? requestedActiveId : firstId;

  const selectItem = useCallback(
    (id: string | null) => {
      if (!isControlled) setInternalActiveId(id);
      onActiveChange?.(id);
    },
    [isControlled, onActiveChange]
  );

  useEffect(() => {
    if (!autoPlay || interacting || items.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const timer = window.setInterval(() => {
      const currentIndex = items.findIndex((item) => item.id === resolvedActiveId);
      const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
      selectItem(items[nextIndex]?.id ?? null);
    }, Math.max(rotationInterval, 1200));

    return () => window.clearInterval(timer);
  }, [autoPlay, interacting, items, resolvedActiveId, rotationInterval, selectItem]);

  return (
    <section
      className={cn(
        "relative w-full overflow-hidden bg-transparent px-4 py-16 text-white sm:px-6 sm:py-20",
        className
      )}
      {...props}
    >
      <div className="relative mx-auto w-full max-w-[1440px]">
        <header className="mx-auto mb-12 max-w-2xl text-center">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-[#F97316]">
            {eyebrow}
          </p>
          <h2 className="text-balance text-2xl font-semibold tracking-tight text-white sm:text-4xl">
            <span className="relative inline-block">
              <span className="relative z-10">{title}</span>
              <svg
                aria-hidden="true"
                className="absolute -bottom-3 left-0 h-3 w-full text-[#F97316] sm:-bottom-3.5 sm:h-3.5"
                viewBox="0 0 100 20"
                preserveAspectRatio="none"
                fill="none"
              >
                <path
                  d="M2 12 Q35 2 95 10"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  pathLength="1"
                >
                  <animate
                    attributeName="stroke-dasharray"
                    values="0 1;1 0"
                    dur="700ms"
                    fill="freeze"
                  />
                </path>
                <path
                  d="M5 15 Q40 18 98 5"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  pathLength="1"
                >
                  <animate
                    attributeName="stroke-dasharray"
                    values="0 1;1 0"
                    dur="800ms"
                    begin="120ms"
                    fill="freeze"
                  />
                </path>
              </svg>
            </span>
          </h2>
          <p className="mx-auto mt-6 max-w-xl text-pretty text-sm leading-6 text-[#A1A1AA]">
            {description}
          </p>
          {footerAction && (
            <div className="mt-6 flex justify-center">{footerAction}</div>
          )}
        </header>

        <ul className="mx-auto grid max-w-5xl grid-cols-1 gap-5 md:grid-cols-3">
          {items.map((item) => {
            const active = item.id === resolvedActiveId;
            const detailsId = `glb-showcase-${item.id}-details`;
            const accent = item.accent ?? "#F97316";

            return (
              <li
                key={item.id}
                className="relative min-h-[268px] min-w-0 flex flex-col justify-between"
              >
                <div
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") {
                      setInteracting(true);
                      selectItem(item.id);
                    }
                  }}
                  onPointerLeave={(event) => {
                    if (event.pointerType === "mouse") setInteracting(false);
                  }}
                  className="group block w-full text-left"
                >
                  <button
                    type="button"
                    aria-expanded={active}
                    aria-controls={detailsId}
                    onClick={() => {
                      setInteracting(true);
                      selectItem(item.id);
                    }}
                    onFocus={() => {
                      setInteracting(true);
                      selectItem(item.id);
                    }}
                    onBlur={() => setInteracting(false)}
                    className="block w-full rounded-[1.25rem] text-left outline-none cursor-pointer"
                  >
                    <div
                      style={{ "--team-accent": accent } as React.CSSProperties}
                      className={cn(
                        "relative overflow-hidden rounded-[1.25rem] border bg-[#121413]/95 p-1.5 backdrop-blur-sm transition-[border-color,box-shadow,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                        active
                          ? "-translate-y-1 border-[color-mix(in_srgb,var(--team-accent)_60%,transparent)] shadow-[0_22px_48px_-28px_color-mix(in_srgb,var(--team-accent)_55%,transparent)]"
                          : "border-white/10 hover:border-white/20",
                        "focus-visible:ring-2 focus-visible:ring-[var(--team-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                      )}
                    >
                      <div
                        className={cn(
                          "h-36 transition-[height] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                          active && "h-48"
                        )}
                      >
                        <AssetStage item={item} active={active} />
                      </div>

                      <div
                        id={detailsId}
                        className={cn(
                          "pointer-events-none absolute inset-x-4 bottom-4 z-10 transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none",
                          active
                            ? "translate-y-0 opacity-100"
                            : "translate-y-3 opacity-0"
                        )}
                      >
                        <p className="line-clamp-3 text-xs leading-[1.45] text-white/85">
                          {item.expertise}
                        </p>
                      </div>
                    </div>
                  </button>

                  <div className="px-2 pt-3 text-center">
                    <h3 className="truncate text-sm font-semibold tracking-tight text-white sm:text-base">
                      {item.name}
                    </h3>
                    <p
                      className={cn(
                        "mt-0.5 truncate font-mono text-[11px] transition-colors duration-300",
                        active ? "text-[var(--team-accent)]" : "text-[#71717A]"
                      )}
                      style={{ "--team-accent": accent } as React.CSSProperties}
                    >
                      {item.role}
                    </p>

                    <div className="mt-2.5 flex items-center justify-center gap-2">
                      {item.href && (
                        <Link
                          href={item.href}
                          className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#141615] px-2.5 py-1 text-[11px] font-medium text-[#D4D4D8] transition-colors hover:border-white/25 hover:text-white"
                        >
                          <span>Inspect</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      )}
                      {item.downloadUrl && (
                        <a
                          href={item.downloadUrl}
                          download
                          className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#141615] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] transition-colors hover:border-white/25 hover:text-white"
                        >
                          <Download className="h-3 w-3" />
                          <span>GLB</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export default TeamRevealGrid;
