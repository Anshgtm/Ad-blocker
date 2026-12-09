"use client";

import { AlertCircle, CheckCircle2, Clock, Loader2 } from "lucide-react";
import type { GenerationDto } from "@platform/shared-types";

export type ViewerLifecycleState =
  | "empty"
  | "image_selected"
  | "queued"
  | "geometry_generation"
  | "texture_processing"
  | "postprocessing"
  | "completed"
  | "failed";

export function deriveViewerState(params: {
  generation: GenerationDto | null;
  hasSelectedImage: boolean;
  hasModelPreview: boolean;
}): { state: ViewerLifecycleState; title: string; detail: string } {
  const { generation, hasSelectedImage, hasModelPreview } = params;

  if (generation) {
    if (generation.status === "failed" || generation.status === "cancelled") {
      return {
        state: "failed",
        title: generation.status === "cancelled" ? "Generation cancelled" : "Generation failed",
        detail:
          generation.error?.message ||
          "The inference job stopped before producing a verified mesh.",
      };
    }
    if (generation.status === "completed") {
      return {
        state: "completed",
        title: "Generation completed",
        detail: "Normalized PBR GLB asset loaded in viewport.",
      };
    }
    if (generation.status === "postprocessing") {
      return {
        state: "postprocessing",
        title: "Post-processing mesh",
        detail: "Validating geometry, recalculating normals, normalizing scale, and exporting GLB.",
      };
    }
    if (
      generation.stage.includes("paint") ||
      generation.stage.includes("texture") ||
      generation.stage.includes("pbr")
    ) {
      return {
        state: "texture_processing",
        title: "Texture processing",
        detail: `Stage: ${generation.stage}`,
      };
    }
    if (generation.status === "generating" || generation.status === "started" || generation.status === "preprocessing") {
      return {
        state: "geometry_generation",
        title: "Geometry generation",
        detail: `Stage: ${generation.stage}`,
      };
    }
    return {
      state: "queued",
      title: "Generation queued",
      detail: "Waiting for an available GPU worker slot via BullMQ.",
    };
  }

  if (hasModelPreview) {
    return {
      state: "completed",
      title: "Model loaded",
      detail: "Interactive GLB mesh ready for inspection.",
    };
  }

  if (hasSelectedImage) {
    return {
      state: "image_selected",
      title: "Image selected",
      detail: "Reference image validated locally. Ready to generate 3D geometry.",
    };
  }

  return {
    state: "empty",
    title: "Empty workspace",
    detail: "Enter a prompt or upload an image in Controls to begin, or load a sample asset.",
  };
}

export function GenerationProgress({
  generation,
  hasSelectedImage,
  hasModelPreview,
}: {
  generation: GenerationDto | null;
  hasSelectedImage: boolean;
  hasModelPreview: boolean;
}) {
  const info = deriveViewerState({ generation, hasSelectedImage, hasModelPreview });
  const isBusy =
    info.state === "queued" ||
    info.state === "geometry_generation" ||
    info.state === "texture_processing" ||
    info.state === "postprocessing";

  return (
    <div className="rounded border border-[#2B302B] bg-[#101110] p-3 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isBusy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#A3E635]" />
          ) : info.state === "failed" ? (
            <AlertCircle className="h-3.5 w-3.5 text-[#EF4444]" />
          ) : info.state === "completed" ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
          ) : (
            <Clock className="h-3.5 w-3.5 text-[#92978F]" />
          )}
          <span className="text-xs font-medium text-[#F5F5F0]">{info.title}</span>
        </div>
        {generation?.progress !== null && generation?.progress !== undefined && (
          <span className="font-mono text-[11px] text-[#A3E635]">{generation.progress}%</span>
        )}
      </div>
      <p className="text-[11px] text-[#92978F] leading-snug">{info.detail}</p>
    </div>
  );
}
