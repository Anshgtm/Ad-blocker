"use client";

import { useState } from "react";
import { Eye, RotateCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModelViewerCanvas } from "@/components/viewer/ModelViewerCanvas";
import { SAMPLE_GLB_ASSETS } from "@/lib/sample-catalog";
import { useViewerStore } from "@/stores/viewer-store";

export function Hero3DShowcase() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const { wireframe, autoRotate, setWireframe, setAutoRotate } = useViewerStore();
  const asset = SAMPLE_GLB_ASSETS[selectedIdx] ?? SAMPLE_GLB_ASSETS[0]!;

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2.5 bg-zinc-950/80">
        <div className="flex items-center gap-2">
          <Badge variant="default">Interactive GLB</Badge>
          <span className="text-xs font-medium text-zinc-200">{asset.title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={wireframe ? "default" : "outline"}
            onClick={() => setWireframe(!wireframe)}
            className="h-7 px-2 text-xs"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Wireframe</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={autoRotate ? "secondary" : "outline"}
            onClick={() => setAutoRotate(!autoRotate)}
            className="h-7 px-2 text-xs"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      <div className="h-[360px] sm:h-[420px]">
        <ModelViewerCanvas modelUrl={asset.glbUrl} compact={true} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-zinc-950/70 px-3.5 py-2.5">
        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_GLB_ASSETS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                idx === selectedIdx
                  ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-300"
                  : "border-border bg-zinc-900 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {item.category}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-zinc-500">Sample PBR GLB Preview · Drag to Orbit</span>
      </div>
    </div>
  );
}
