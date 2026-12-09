import type { GenerationStatus } from "@platform/shared-types";
import { Badge } from "@/components/ui/badge";

const STATUS_MAP: Record<
  GenerationStatus,
  { label: string; variant: "default" | "success" | "secondary" | "destructive" | "warning" | "outline" }
> = {
  queued: { label: "Queued", variant: "outline" },
  started: { label: "Started", variant: "warning" },
  preprocessing: { label: "Preprocessing", variant: "warning" },
  generating: { label: "Generating", variant: "warning" },
  postprocessing: { label: "Post-Processing", variant: "warning" },
  completed: { label: "Completed", variant: "success" },
  failed: { label: "Failed", variant: "destructive" },
  cancelled: { label: "Cancelled", variant: "secondary" },
};

export function GenerationStatusBadge({ status }: { status: GenerationStatus }) {
  const cfg = STATUS_MAP[status] ?? { label: status, variant: "secondary" as const };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
