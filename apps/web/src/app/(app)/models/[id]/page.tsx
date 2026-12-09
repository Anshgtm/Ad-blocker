"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Trash2 } from "lucide-react";
import type { ModelFormat } from "@platform/shared-types";
import { EmptyState, LoadingState } from "@/components/common/States";
import { ModelViewer } from "@/components/viewer/ModelViewerCanvas";
import { ModelInspector } from "@/components/workspace/ModelInspector";
import { Button } from "@/components/ui/button";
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
      <div className="mx-auto max-w-[1440px] p-6">
        <LoadingState label="Loading 3D asset" />
      </div>
    );
  }

  if (isError || !data?.model) {
    return (
      <div className="mx-auto max-w-lg p-12">
        <EmptyState
          title="3D Model Not Found"
          description="The requested model may have been deleted or belongs to a different account."
          action={
            <Button asChild size="sm">
              <Link href="/history">Back to History</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const { model, viewUrl } = data;

  return (
    <div className="flex flex-col bg-[#101110] lg:h-[calc(100vh-3.5rem)] lg:overflow-hidden">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-[#2B302B] bg-[#171917] px-4">
        <Button asChild size="sm" variant="ghost">
          <Link href="/history">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to History</span>
          </Link>
        </Button>

        <Button
          type="button"
          size="sm"
          variant="destructive"
          onClick={() => deleteMutation.mutate()}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Delete Asset</span>
        </Button>
      </div>

      <div className="flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
        <div className="flex-1 min-h-[420px]">
          <ModelViewer
            modelUrl={viewUrl}
            title={`Model ${model.id.slice(-8)}`}
            isSample={false}
          />
        </div>

        <aside className="w-full border-t border-[#2B302B] bg-[#171917] p-4 lg:w-[310px] lg:border-t-0 lg:border-l lg:overflow-y-auto">
          <ModelInspector
            modelName={`Model ${model.id.slice(-8)}`}
            generation={null}
            modelRecord={model}
            liveMetrics={liveMetrics}
            providerLabel={model.metadata.provider}
            outputFormat={model.format}
            isSample={false}
            previewUrl={viewUrl}
            hasSelectedImage={false}
            isRunning={false}
            onDownloadFormat={(fmt) => void handleDownload(fmt)}
          />
        </aside>
      </div>
    </div>
  );
}
