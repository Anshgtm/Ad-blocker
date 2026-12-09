"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, Download, ExternalLink, Search, Trash2 } from "lucide-react";
import { EmptyState, LoadingState } from "@/components/common/States";
import { GenerationStatusBadge } from "@/components/workspace/GenerationStatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { generationsApi, modelsApi } from "@/lib/api-client";

export default function HistoryPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data, isLoading } = useQuery({
    queryKey: ["generations", "history", { search, modeFilter, statusFilter }],
    queryFn: () =>
      generationsApi.list({
        limit: 30,
        search: search.trim() || undefined,
        type: modeFilter === "all" ? undefined : modeFilter,
        status: statusFilter === "all" ? undefined : statusFilter,
      }),
  });

  const deleteModelMutation = useMutation({
    mutationFn: (modelId: string) => modelsApi.remove(modelId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["generations"] });
    },
  });

  const handleDownload = async (modelId: string) => {
    const res = await modelsApi.getDownloadUrl(modelId, "glb");
    const a = document.createElement("a");
    a.href = res.downloadUrl;
    a.download = res.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const generations = data?.generations ?? [];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#2B302B] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#92978F]">
            Archive
          </span>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#F5F5F0]">
            Generation History
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#71776F]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by prompt..."
              className="h-8 pl-8 text-xs"
            />
          </div>

          <Select value={modeFilter} onValueChange={setModeFilter}>
            <SelectTrigger className="h-8 w-[132px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Modes</SelectItem>
              <SelectItem value="text-to-3d">Text-to-3D</SelectItem>
              <SelectItem value="image-to-3d">Image-to-3D</SelectItem>
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-8 w-[132px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="generating">Generating</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <LoadingState label="Loading generation archive" />
      ) : generations.length === 0 ? (
        <EmptyState
          title="No generation records found"
          description="Submitted Text-to-3D and Image-to-3D jobs appear here with thumbnails and export links."
          action={
            <Button asChild size="sm">
              <Link href="/workspace">Start Generation</Link>
            </Button>
          }
        />
      ) : (
        <div className="divide-y divide-[#2B302B] rounded-md border border-[#2B302B] bg-[#171917]">
          {generations.map((gen) => (
            <div
              key={gen.id}
              className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="h-14 w-20 shrink-0 overflow-hidden rounded border border-[#2B302B] bg-[#101110] flex items-center justify-center">
                  {gen.model?.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={gen.model.thumbnailUrl}
                      alt={gen.prompt ?? "Model thumbnail"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Box className="h-4 w-4 text-[#71776F]" />
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <GenerationStatusBadge status={gen.status} />
                    <span className="font-mono text-[11px] text-[#92978F]">{gen.type}</span>
                    <span className="font-mono text-[11px] text-[#71776F]">· {gen.provider}</span>
                  </div>
                  <p className="text-sm font-medium text-[#F5F5F0] truncate">
                    {gen.prompt || "Image-to-3D model"}
                  </p>
                  <p className="font-mono text-[10px] text-[#71776F]">
                    {gen.id} · {new Date(gen.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {gen.model ? (
                  <>
                    <Button asChild size="sm" variant="secondary">
                      <Link href={`/models/${gen.model.id}`}>
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open Model</span>
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleDownload(gen.model!.id)}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>GLB</span>
                    </Button>
                    <button
                      type="button"
                      onClick={() => deleteModelMutation.mutate(gen.model!.id)}
                      aria-label="Delete model"
                      className="rounded p-1.5 text-[#71776F] hover:bg-[#222622] hover:text-[#EF4444] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/workspace?generationId=${gen.id}`}>Open Job</Link>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
