"use client";

import { Fragment, type CSSProperties } from "react";
import { motionTokens } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";
import styles from "./text-reveal.module.css";

export interface TextRevealProps {
  text: string;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  id?: string;
  delay?: number;
}

const MAX_STAGGER = motionTokens.duration.considered;

export function TextReveal({ text, as = "h2", className, id, delay = 0 }: TextRevealProps) {
  const Tag = as;
  const lines = text.split("\n").map((line) => line.split(" ").filter(Boolean));
  const count = lines.reduce((total, words) => total + words.length, 0);
  const step = Math.min(motionTokens.stagger.word, MAX_STAGGER / Math.max(count, 1));
  const blur = as === "p" ? motionTokens.blur.soft : motionTokens.blur.text;
  let index = 0;
  const spoken = text.replace(/\n/g, " ");
  const named = as !== "p";

  return (
    <Tag
      id={id}
      aria-label={named ? spoken : undefined}
      className={cn(styles.reveal, className)}
      style={{ "--reveal-blur": `${blur}px` } as CSSProperties}
    >
      {named ? null : <span className={styles.srOnly}>{spoken}</span>}
      {lines.map((words, lineIndex) => (
        <Fragment key={lineIndex}>
          <span className={styles.line} aria-hidden="true">
            {words.map((word, wordIndex) => {
              const position = index++;
              return (
                <Fragment key={`${word}-${position}`}>
                  <span className={styles.clip}>
                    <span
                      className={styles.word}
                      style={
                        {
                          "--reveal-delay": `${delay + position * step + lineIndex * step}s`,
                        } as CSSProperties
                      }
                    >
                      {word}
                    </span>
                  </span>
                  {wordIndex < words.length - 1 ? " " : null}
                </Fragment>
              );
            })}
          </span>
          {lineIndex < lines.length - 1 ? " " : null}
        </Fragment>
      ))}
    </Tag>
  );
}

export default TextReveal;
