"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, type Variants } from "framer-motion";
import { motionTokens } from "@/lib/motion-tokens";
import { cn } from "@/lib/utils";
import { AnimatedCounter } from "./AnimatedCounter";
import styles from "./metric-card.module.css";

export interface MetricCardProps {
  label: string;
  value: number;
  suffix?: string;
  context: string;
  change?: string;
  className?: string;
}

const rise: Variants = {
  hidden: (direction: number) => ({
    opacity: 0,
    y: `${0.3 * direction}em`,
    filter: `blur(${motionTokens.blur.soft}px)`,
  }),
  shown: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.enter] },
  },
  gone: (direction: number) => ({
    opacity: 0,
    y: `${-0.3 * direction}em`,
    filter: `blur(${motionTokens.blur.subtle}px)`,
    transition: { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.standard] },
  }),
};
const fade: Variants = {
  hidden: { opacity: 0, y: 0, filter: "blur(0px)" },
  shown: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: motionTokens.duration.instant } },
  gone: { opacity: 0, y: 0, filter: "blur(0px)", transition: { duration: motionTokens.duration.instant } },
};
const amountIn = (text: string) => Number(text.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/)?.[0] ?? NaN);

function Swap({ text, morph = false, block = false }: { text: string; morph?: boolean; block?: boolean }) {
  const reduceMotion = !!useReducedMotion();
  const sizer = useRef<HTMLSpanElement>(null);
  const width = useMotionValue<number | "auto">("auto");
  const direction = Number.isFinite(amountIn(text)) ? 1 : 1;

  useEffect(() => {
    const node = sizer.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    let measured: string | null = null;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const next = entry.borderBoxSize?.[0]?.inlineSize ?? node.offsetWidth;
      if (next && measured !== null && measured !== node.textContent && !reduceMotion) {
        animate(width, next, motionTokens.spring.morph);
      } else {
        width.jump(next || "auto");
      }
      measured = next ? node.textContent : null;
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [morph, reduceMotion, width]);

  return (
    <motion.span className={block ? styles.swapBlock : styles.swap} style={morph ? { width } : undefined}>
      {morph && (
        <span ref={sizer} className={styles.sizer} aria-hidden="true">
          {text}
        </span>
      )}
      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <motion.span
          key={text}
          className={styles.text}
          custom={direction}
          variants={reduceMotion ? fade : rise}
          initial="hidden"
          animate="shown"
          exit="gone"
        >
          {text}
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}

export function MetricCard({ label, value, suffix, context, change, className }: MetricCardProps) {
  const reduceMotion = !!useReducedMotion();
  return (
    <article className={cn(styles.card, className)}>
      <div className={styles.top}>
        <span>
          <Swap text={label} block />
        </span>
        <AnimatePresence initial={false}>
          {change && (
            <motion.small
              key="change"
              data-trend={/^[+]/.test(change) ? "up" : /^[-−]/.test(change) ? "down" : undefined}
              initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{
                opacity: 0,
                scale: reduceMotion ? 1 : 0.96,
                transition: { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.standard] },
              }}
              transition={reduceMotion ? { duration: 0 } : motionTokens.spring.snappy}
            >
              <Swap text={change} morph />
            </motion.small>
          )}
        </AnimatePresence>
      </div>
      <AnimatedCounter value={value} suffix={suffix} animateOnView />
      <p>
        <Swap text={context} block />
      </p>
    </article>
  );
}

export default MetricCard;
