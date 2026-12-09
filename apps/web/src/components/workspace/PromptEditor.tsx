"use client";

import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const PROMPT_SUGGESTIONS = [
  {
    label: "Sports Coupe",
    prompt:
      "A highly realistic futuristic sports car with metallic black paint, carbon fibre details, aggressive headlights, realistic wheels and studio lighting.",
  },
  {
    label: "Aerospace Core",
    prompt:
      "Precision aerospace gyroscope core with brushed titanium gimbal rings and subtle emerald emissive inner crystal.",
  },
  {
    label: "Rangefinder Camera",
    prompt:
      "Vintage mechanical rangefinder camera with brushed magnesium top plate, pebbled black leather grip, and coated glass optics.",
  },
];

export function PromptEditor({
  value,
  onChange,
  label = "Prompt",
  placeholder = "Describe object geometry, materials, surface finish, and proportions...",
  rows = 4,
  showPresets = true,
  id = "prompt-editor",
}: {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  rows?: number;
  showPresets?: boolean;
  id?: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        <span className="font-mono text-[10px] text-[#71776F]">{value.length}/1000</span>
      </div>
      <Textarea
        id={id}
        rows={rows}
        maxLength={1000}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="resize-y text-xs leading-relaxed"
      />
      {showPresets && (
        <div className="flex flex-wrap gap-1.5">
          {PROMPT_SUGGESTIONS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onChange(item.prompt)}
              className="rounded border border-[#2B302B] bg-[#1C1F1C] px-2 py-0.5 text-[11px] text-[#92978F] transition-colors hover:border-[#A3E635]/40 hover:text-[#F5F5F0] cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
