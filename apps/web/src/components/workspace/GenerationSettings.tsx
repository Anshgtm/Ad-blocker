"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type {
  AiProviderId,
  GenerationQuality,
  ModelFormat,
  ProjectDto,
  ProviderDescriptor,
} from "@platform/shared-types";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export function GenerationSettings({
  mode,
  providers,
  provider,
  selectedProviderMeta,
  quality,
  outputFormat,
  removeBackground,
  projectId,
  projects,
  onProviderChange,
  onQualityChange,
  onOutputFormatChange,
  onRemoveBackgroundChange,
  onProjectChange,
}: {
  mode: "text-to-3d" | "image-to-3d";
  providers: ProviderDescriptor[];
  provider: AiProviderId;
  selectedProviderMeta: ProviderDescriptor | null;
  quality: GenerationQuality;
  outputFormat: ModelFormat;
  removeBackground: boolean;
  projectId: string;
  projects: ProjectDto[];
  onProviderChange: (id: AiProviderId) => void;
  onQualityChange: (q: GenerationQuality) => void;
  onOutputFormatChange: (fmt: ModelFormat) => void;
  onRemoveBackgroundChange: (val: boolean) => void;
  onProjectChange: (id: string) => void;
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false);

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>AI Model Provider</Label>
        <Select value={provider} onValueChange={(v) => onProviderChange(v as AiProviderId)}>
          <SelectTrigger className="text-xs">
            <SelectValue placeholder="Select provider" />
          </SelectTrigger>
          <SelectContent>
            {providers.map((item) => (
              <SelectItem key={item.id} value={item.id}>
                <span>{item.name}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {selectedProviderMeta && (
          <div className="rounded border border-[#2B302B] bg-[#101110] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-[#92978F]">
                VRAM ≥ {selectedProviderMeta.minVramGb} GB
              </span>
              <Badge variant={selectedProviderMeta.available ? "success" : "warning"}>
                {selectedProviderMeta.available ? "Ready" : "Unavailable"}
              </Badge>
            </div>
            <p className="font-mono text-[10px] text-[#71776F]">
              {selectedProviderMeta.license}
            </p>
            {!selectedProviderMeta.available && selectedProviderMeta.unavailableReason && (
              <p className="text-[11px] text-amber-300/90 leading-snug">
                {selectedProviderMeta.unavailableReason}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <Label>Quality Preset</Label>
        <Select value={quality} onValueChange={(v) => onQualityChange(v as GenerationQuality)}>
          <SelectTrigger className="text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="draft">Draft (Fast topology)</SelectItem>
            <SelectItem value="standard">Standard (Balanced PBR)</SelectItem>
            <SelectItem value="high">High (Full resolution PBR)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {mode === "image-to-3d" && (
        <div className="flex items-center justify-between rounded border border-[#2B302B] bg-[#101110] px-3 py-2">
          <div>
            <p className="text-xs font-medium text-[#F5F5F0]">Isolate Background</p>
            <p className="text-[10px] text-[#71776F]">rembg foreground mask</p>
          </div>
          <Switch checked={removeBackground} onCheckedChange={onRemoveBackgroundChange} />
        </div>
      )}

      <div className="border-t border-[#2B302B] pt-3">
        <button
          type="button"
          onClick={() => setAdvancedOpen((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-medium text-[#92978F] hover:text-[#F5F5F0] cursor-pointer"
        >
          <span>Advanced settings</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${
              advancedOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {advancedOpen && (
          <div className="mt-3 space-y-3">
            <div className="space-y-1.5">
              <Label>Output Format</Label>
              <Select
                value={outputFormat}
                onValueChange={(v) => onOutputFormatChange(v as ModelFormat)}
              >
                <SelectTrigger className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(selectedProviderMeta?.supportedFormats ?? ["glb"]).map((fmt) => (
                    <SelectItem key={fmt} value={fmt}>
                      {fmt.toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Project Assignment</Label>
              <Select value={projectId} onValueChange={onProjectChange}>
                <SelectTrigger className="text-xs">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {projects.map((proj) => (
                    <SelectItem key={proj.id} value={proj.id}>
                      {proj.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
