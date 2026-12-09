"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, Trash2 } from "lucide-react";
import type { ModelFormat } from "@platform/shared-types";
import { ModelViewerCanvas } from "@/components/viewer/ModelViewerCanvas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { modelsApi } from "@/lib/api-client";
import { useViewerStore } from "@/stores/viewer-store";

export default function ModelDetailViewerPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const modelId = params.id;
  const { liveMetrics } = useViewerStore();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["model", modelId],
    queryFn: () => modelsApi.getById(modelId),
    enabled: Boolean(modelId),
  });

  const deleteMutation = useMutation({
    mutationFn: () => modelsApi.remove(modelId),
    onSuccess: () => router.push("/history"),
  });

  const handleDownload = async (format: ModelFormat) => {
    const res = await modelsApi.getDownloadUrl(modelId, format);
    const a = document.createElement("a");
    a.href = res.downloadUrl;
    a.download = res.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl p-6 space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-[600px]" />
      </div>
    );
  }

  if (isError || !data?.model) {
    return (
      <div className="mx-auto max-w-lg p-12 text-center space-y-4">
        <p className="text-base font-medium">3D Model Not Found</p>
        <p className="text-xs text-muted-foreground">
          The requested asset may have been deleted or belongs to another account.
        </p>
        <Button asChild size="sm">
          <Link href="/history">Back to History</Link>
        </Button>
      </div>
    );
  }

  const { model, viewUrl } = data;

  return (
    <div className="mx-auto max-w-[1600px] p-4 space-y-4">
      <div className="flex items-center justify-between">
        <Button asChild size="sm" variant="ghost">
          <Link href="/history">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to History</span>
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{model.metadata.provider}</Badge>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={() => deleteMutation.mutate()}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-9 h-[640px]">
          <ModelViewerCanvas
            modelUrl={viewUrl}
            title={`Model ${model.id.slice(-8)}`}
            isSample={false}
          />
        </div>

        <Card className="lg:col-span-3 flex flex-col justify-between">
          <CardHeader>
            <CardTitle>Model Inspection</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-xs flex-1">
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-zinc-400">Provider</span>
                <span className="font-mono text-zinc-200">{model.metadata.provider}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Polygons</span>
                <span className="font-mono text-zinc-200">
                  {model.polygonCount ?? liveMetrics?.polygonCount ?? "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Vertices</span>
                <span className="font-mono text-zinc-200">
                  {model.metadata.vertexCount ?? liveMetrics?.vertexCount ?? "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Dimensions</span>
                <span className="font-mono text-zinc-200">
                  {model.metadata.boundingBox?.dimensions
                    ? model.metadata.boundingBox.dimensions.join(" × ")
                    : liveMetrics?.dimensions
                      ? liveMetrics.dimensions.join(" × ")
                      : "—"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Watertight</span>
                <span className="font-mono text-zinc-200">
                  {model.metadata.isWatertight === null
                    ? "—"
                    : model.metadata.isWatertight
                      ? "Yes"
                      : "Open Shell"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">File Size</span>
                <span className="font-mono text-zinc-200">
                  {(model.fileSize / 1024).toFixed(1)} KB
                </span>
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <p className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                Supported Exports
              </p>
              {model.supportedFormats.map((fmt) => (
                <Button
                  key={fmt}
                  type="button"
                  variant={fmt === "glb" ? "default" : "outline"}
                  className="w-full"
                  onClick={() => void handleDownload(fmt)}
                >
                  <Download className="h-4 w-4" />
                  <span>Download {fmt.toUpperCase()}</span>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
