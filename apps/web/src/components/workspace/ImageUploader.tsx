"use client";

import { Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function ImageUploader({
  previewUrl,
  dimensions,
  error,
  isUploading,
  onSelectFile,
  onClear,
  label = "Reference Image",
}: {
  previewUrl: string | null;
  dimensions: { width: number; height: number } | null;
  error: string | null;
  isUploading?: boolean;
  onSelectFile: (file: File | undefined) => void;
  onClear: () => void;
  label?: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <span className="font-mono text-[10px] text-[#71776F]">PNG · JPG · WEBP</span>
      </div>

      <label className="flex min-h-[132px] flex-col items-center justify-center rounded-md border border-dashed border-[#2B302B] bg-[#101110] p-3 text-center transition-colors duration-150 hover:border-[#A3E635]/50 cursor-pointer">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(e) => onSelectFile(e.target.files?.[0])}
        />
        {previewUrl ? (
          <div className="w-full space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Reference subject"
              className="mx-auto max-h-32 rounded border border-[#2B302B] object-contain"
            />
            <p className="font-mono text-[10px] text-[#92978F]">
              {isUploading
                ? "Uploading reference..."
                : dimensions
                  ? `${dimensions.width} × ${dimensions.height} px`
                  : "Image ready"}
            </p>
          </div>
        ) : (
          <div className="space-y-1.5 py-2">
            <Upload className="mx-auto h-4 w-4 text-[#92978F]" />
            <p className="text-xs font-medium text-[#F5F5F0]">Upload object photograph</p>
            <p className="font-mono text-[10px] text-[#71776F]">Max 15 MB · 128–4096 px</p>
          </div>
        )}
      </label>

      {previewUrl && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={onClear}
          className="h-7 px-2 text-xs"
        >
          <X className="h-3.5 w-3.5" />
          <span>Remove image</span>
        </Button>
      )}

      {error && <p className="text-[11px] text-[#EF4444]">{error}</p>}
    </div>
  );
}
