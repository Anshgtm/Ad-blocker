"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Box, Download } from "lucide-react";
import type { SampleAsset } from "@/lib/sample-catalog";
import { AnimatedCounter } from "@/components/arc/AnimatedCounter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export function ModelCard({
  sample,
  active,
  onPreview,
}: {
  sample: SampleAsset;
  active?: boolean;
  onPreview?: (sample: SampleAsset) => void;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      whileHover={prefersReducedMotion ? undefined : { y: -4 }}
      transition={{ type: "spring", stiffness: 320, damping: 24 }}
      className={`flex flex-col justify-between rounded-xl border bg-[#070709]/90 backdrop-blur-sm p-4 transition-colors duration-150 ${
        active ? "border-[#F97316]/60" : "border-white/10 hover:border-white/25"
      }`}
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="outline">{sample.category}</Badge>
          <AnimatedCounter
            value={sample.polygonsEstimate}
            suffix=" tris"
            animateOnView
            className="!text-[11px] !font-mono !text-[#71776F]"
          />
        </div>
        <h3 className="text-sm font-medium text-[#F5F5F0]">{sample.title}</h3>
        <p className="text-xs text-[#92978F] line-clamp-2 leading-relaxed">
          {sample.promptExample}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 pt-2">
        <span className="font-mono text-[10px] text-[#71776F] truncate">
          {sample.supportedFormats.join(" / ").toUpperCase()} · SAMPLE GLB
        </span>
        <div className="flex items-center gap-1.5">
          {onPreview ? (
            <Button type="button" size="sm" variant="secondary" onClick={() => onPreview(sample)}>
              <Box className="h-3.5 w-3.5" />
              <span>Preview</span>
            </Button>
          ) : (
            <Button asChild size="sm" variant="secondary">
              <Link href={`/workspace?sample=${sample.id}`}>
                <span>Inspect</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
          <Button asChild size="icon" variant="outline" title="Download sample GLB">
            <a href={sample.glbUrl} download>
              <Download className="h-3.5 w-3.5" />
            </a>
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
