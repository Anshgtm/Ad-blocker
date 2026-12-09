"use client";

import { ChevronDown, Download } from "lucide-react";
import type { ModelFormat } from "@platform/shared-types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ExportMenu({
  supportedFormats,
  sampleUrl,
  isSample,
  onDownloadModelFormat,
}: {
  supportedFormats: ModelFormat[];
  sampleUrl?: string | null;
  isSample?: boolean;
  onDownloadModelFormat?: (fmt: ModelFormat) => void;
}) {
  if (isSample && sampleUrl) {
    return (
      <Button asChild variant="outline" className="w-full">
        <a href={sampleUrl} download>
          <Download className="h-4 w-4" />
          <span>Download Sample GLB</span>
        </a>
      </Button>
    );
  }

  if (supportedFormats.length === 0 || !onDownloadModelFormat) {
    return (
      <Button type="button" variant="outline" className="w-full" disabled>
        <Download className="h-4 w-4" />
        <span>No verified export ready</span>
      </Button>
    );
  }

  const primaryFormat = supportedFormats[0]!;

  return (
    <div className="flex gap-1.5">
      <Button
        type="button"
        className="flex-1"
        onClick={() => onDownloadModelFormat(primaryFormat)}
      >
        <Download className="h-4 w-4" />
        <span>Download {primaryFormat.toUpperCase()}</span>
      </Button>

      {supportedFormats.length > 1 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon" aria-label="More export formats">
              <ChevronDown className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {supportedFormats.map((fmt) => (
              <DropdownMenuItem key={fmt} onClick={() => onDownloadModelFormat(fmt)}>
                <Download className="h-3.5 w-3.5 text-[#92978F]" />
                <span className="font-mono">{fmt.toUpperCase()}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
