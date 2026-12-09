"use client";

import type { ReactNode } from "react";
import { PanelLeftClose, PanelRightClose } from "lucide-react";
import { cn } from "@/lib/utils";

export function Sidebar({
  title,
  side,
  open,
  onToggle,
  children,
  className,
}: {
  title: string;
  side: "left" | "right";
  open: boolean;
  onToggle?: () => void;
  children: ReactNode;
  className?: string;
}) {
  if (!open) return null;

  return (
    <aside
      className={cn(
        "flex flex-col bg-[#171917] text-[#F5F5F0]",
        side === "left" ? "border-r border-[#2B302B]" : "border-l border-[#2B302B]",
        className
      )}
    >
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[#2B302B] px-3.5">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#92978F]">
          {title}
        </span>
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={`Collapse ${title}`}
            className="rounded p-1 text-[#71776F] hover:bg-[#222622] hover:text-[#F5F5F0] cursor-pointer"
          >
            {side === "left" ? (
              <PanelLeftClose className="h-3.5 w-3.5" />
            ) : (
              <PanelRightClose className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto p-3.5">{children}</div>
    </aside>
  );
}
