"use client";

import { AlertTriangle, RefreshCw } from "lucide-react";
import type { GenerationDto, ModelDto, ModelFormat } from "@platform/shared-types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ExportMenu } from "@/components/workspace/ExportMenu";
import { GenerationProgress } from "@/components/workspace/GenerationProgress";
import { GenerationStatusBadge } from "@/components/workspace/GenerationStatusBadge";
import type { LiveMeshMetrics } from "@/stores/viewer-store";

export function ModelInspector({
  modelName,
  generation,
  modelRecord,
  liveMetrics,
  providerLabel,
  outputFormat,
  isSample,
  previewUrl,
  hasSelectedImage,
  isRunning,
  onDownloadFormat,
  onCancel,
  onRegenerate,
}: {
  modelName: string;
  generation: GenerationDto | null;
  modelRecord: ModelDto | null;
  liveMetrics: LiveMeshMetrics | null;
  providerLabel: string;
  outputFormat: ModelFormat;
  isSample: boolean;
  previewUrl: string | null;
  hasSelectedImage: boolean;
  isRunning: boolean;
  onDownloadFormat: (fmt: ModelFormat) => void;
  onCancel?: () => void;
  onRegenerate?: () => void;
}) {
  const polygons = modelRecord?.polygonCount ?? liveMetrics?.polygonCount ?? null;
  const vertices = modelRecord?.metadata.vertexCount ?? liveMetrics?.vertexCount ?? null;
  const dimensions =
    modelRecord?.metadata.boundingBox?.dimensions ?? liveMetrics?.dimensions ?? null;

  return (
    <div className="flex h-full flex-col justify-between gap-5">
      <div className="space-y-4">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#71776F]">
              Asset
            </span>
            {generation ? (
              <GenerationStatusBadge status={generation.status} />
            ) : isSample ? (
              <Badge variant="outline">Sample GLB</Badge>
            ) : null}
          </div>
          <p className="text-sm font-medium text-[#F5F5F0] truncate">{modelName}</p>
          {generation && (
            <p className="font-mono text-[10px] text-[#71776F] truncate">
              ID: {generation.id}
            </p>
          )}
        </div>

        <GenerationProgress
          generation={generation}
          hasSelectedImage={hasSelectedImage}
          hasModelPreview={Boolean(previewUrl)}
        />

        {generation?.isMock && (
          <div className="rounded border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11px] text-amber-200 flex items-start gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>Dev fixture adapter (`dev-mock`). Not produced by real GPU weights.</span>
          </div>
        )}

        <Separator className="bg-[#2B302B]" />

        <div className="space-y-2 text-xs">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#71776F]">
            Geometry & Format
          </p>
          <div className="flex justify-between">
            <span className="text-[#92978F]">File Format</span>
            <span className="font-mono text-[#F5F5F0] uppercase">
              {modelRecord?.format ?? outputFormat}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#92978F]">Dimensions (m)</span>
            <span className="font-mono text-[#F5F5F0]">
              {dimensions ? dimensions.join(" × ") : "—"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#92978F]">Polygons</span>
            <span className="font-mono text-[#F5F5F0]">
              {polygons !== null ? polygons.toLocaleString() : "—"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#92978F]">Vertices</span>
            <span className="font-mono text-[#F5F5F0]">
              {vertices !== null ? vertices.toLocaleString() : "—"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#92978F]">File Size</span>
            <span className="font-mono text-[#F5F5F0]">
              {modelRecord?.fileSize ? `${(modelRecord.fileSize / 1024).toFixed(1)} KB` : "—"}
            </span>
          </div>
        </div>

        <Separator className="bg-[#2B302B]" />

        <div className="space-y-2 text-xs">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#71776F]">
            Textures & Generation
          </p>
          <div className="flex items-start justify-between gap-3">
            <span className="text-[#92978F] shrink-0">Provider</span>
            <span className="font-mono text-[#F5F5F0] text-right break-words">
              {generation?.provider ?? providerLabel}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#92978F]">PBR Maps</span>
            <span className="font-mono text-[#F5F5F0] text-right">
              {modelRecord?.textureInformation?.maps?.length
                ? modelRecord.textureInformation.maps.join(", ")
                : isSample
                  ? "pbrMetallicRoughness"
                  : "—"}
            </span>
          </div>
          {generation?.strategy && (
            <div className="flex justify-between">
              <span className="text-[#92978F]">Pipeline</span>
              <span className="font-mono text-[#F5F5F0]">{generation.strategy}</span>
            </div>
          )}
        </div>

        {generation?.intermediateImageUrl && (
          <div className="space-y-1.5 border-t border-[#2B302B] pt-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#71776F]">
              Intermediate 2D View
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={generation.intermediateImageUrl}
              alt="Intermediate reference"
              className="w-full rounded border border-[#2B302B] object-cover"
            />
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-[#2B302B] pt-3">
        {isRunning && onCancel && (
          <Button type="button" variant="destructive" className="w-full" onClick={onCancel}>
            Cancel Generation
          </Button>
        )}

        <ExportMenu
          supportedFormats={modelRecord?.supportedFormats ?? []}
          sampleUrl={previewUrl}
          isSample={isSample}
          onDownloadModelFormat={onDownloadFormat}
        />

        {generation && !isRunning && onRegenerate && (
          <Button type="button" variant="secondary" className="w-full" onClick={onRegenerate}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Regenerate</span>
          </Button>
        )}
      </div>
    </div>
  );
}
