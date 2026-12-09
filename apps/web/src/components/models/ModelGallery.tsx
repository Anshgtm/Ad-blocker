"use client";

import { ModelCard } from "@/components/models/ModelCard";
import type { SampleAsset } from "@/lib/sample-catalog";

export function ModelGallery({
  samples,
  activeId,
  onSelect,
}: {
  samples: SampleAsset[];
  activeId?: string;
  onSelect?: (sample: SampleAsset) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {samples.map((sample) => (
        <ModelCard
          key={sample.id}
          sample={sample}
          active={activeId === sample.id}
          onPreview={onSelect}
        />
      ))}
    </div>
  );
}
