"use client";

import React, { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FaqAccordionItem {
  question: string;
  answer: React.ReactNode;
}

export interface FaqAccordionProps extends React.HTMLAttributes<HTMLDivElement> {
  items: FaqAccordionItem[];
  defaultOpenIndex?: number | null;
}

/**
 * Vengeance UI FaqAccordion adapted to MeshForge's #171917/#2B302B/#A3E635 left-rail styling.
 */
export function FaqAccordion({
  items,
  defaultOpenIndex = 0,
  className,
  ...props
}: FaqAccordionProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(defaultOpenIndex);

  const toggleItem = (index: number) => {
    setActiveIndex((prev) => (prev === index ? null : index));
  };

  return (
    <div className={cn("w-full", className)} {...props}>
      <ul className="flex flex-col border border-white/10 rounded-lg overflow-hidden bg-[#070709]/90 backdrop-blur-sm divide-y divide-white/10">
        {items.map((item, index) => {
          const isActive = activeIndex === index;
          return (
            <li key={item.question} className="w-full">
              <button
                type="button"
                onClick={() => toggleItem(index)}
                aria-expanded={isActive}
                className={cn(
                  "relative flex w-full items-center justify-between gap-4 border-l-[4px] px-5 py-4 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#A3E635]",
                  isActive
                    ? "border-l-[#A3E635] bg-[#1C1F1C] text-[#F5F5F0]"
                    : "border-l-[#2B302B] bg-transparent text-[#92978F] hover:border-l-[#71776F] hover:bg-[#1C1F1C]/60 hover:text-[#F5F5F0]"
                )}
              >
                <span className="text-sm font-medium leading-snug">{item.question}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded border transition-colors",
                    isActive
                      ? "border-[#A3E635]/40 bg-[#A3E635]/10 text-[#A3E635]"
                      : "border-[#2B302B] bg-[#101110] text-[#71776F]"
                  )}
                >
                  {isActive ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                </span>
              </button>

              <div
                className={cn(
                  "grid border-l-[4px] transition-all duration-200 ease-out",
                  isActive
                    ? "grid-rows-[1fr] border-l-[#A3E635] bg-[#1C1F1C]/70"
                    : "grid-rows-[0fr] border-l-[#2B302B] bg-transparent"
                )}
              >
                <div className="overflow-hidden">
                  <div className="px-5 pb-4 pt-0.5 text-sm leading-relaxed text-[#92978F]">
                    {item.answer}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default FaqAccordion;
