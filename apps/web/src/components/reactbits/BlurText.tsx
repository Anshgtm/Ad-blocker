"use client";

import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface BlurTextProps {
  text: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
  delay?: number;
  stepDelay?: number;
}

/**
 * React Bits–style word-by-word blur-to-sharp reveal animation.
 */
export function BlurText({
  text,
  as = "h2",
  className,
  delay = 0,
  stepDelay = 0.055,
}: BlurTextProps) {
  const prefersReducedMotion = useReducedMotion();
  const lines = text.split("\n");
  let wordIndex = 0;

  const Tag = as;

  return (
    <Tag className={cn("inline-block", className)}>
      {lines.map((line, lineIdx) => {
        const words = line.split(" ").filter(Boolean);
        return (
          <span key={lineIdx} className="block">
            {words.map((word, idx) => {
              const currentIdx = wordIndex++;
              if (prefersReducedMotion) {
                return (
                  <span key={`${word}-${currentIdx}`} className="inline-block">
                    {word}
                    {idx < words.length - 1 ? "\u00A0" : ""}
                  </span>
                );
              }
              return (
                <motion.span
                  key={`${word}-${currentIdx}`}
                  className="inline-block will-change-[transform,opacity,filter]"
                  initial={{ opacity: 0, y: 10, filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{
                    duration: 0.45,
                    delay: delay + currentIdx * stepDelay,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  {word}
                  {idx < words.length - 1 ? "\u00A0" : ""}
                </motion.span>
              );
            })}
          </span>
        );
      })}
    </Tag>
  );
}
