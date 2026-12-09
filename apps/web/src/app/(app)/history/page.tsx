"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, Download, ExternalLink, Search, Trash2 } from "lucide-react";
import { GenerationStatusBadge } from "@/components/workspace/GenerationStatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
            Archive
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Generation History</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by prompt..."
              className="h-8 pl-8 text-xs"
            />
          </div>

          <Select value={modeFilter} onValueChange={setModeFilter}>
            <SelectTrigger className="h-8 w-[135px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Modes</SelectItem>
              <SelectItem value="text-to-3d">Text-to-3D</SelectItem>
              <SelectItem value="image-to-3d">Image-to-3D</SelectItem>
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-8 w-[135px] text-xs">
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
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : generations.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <Box className="mx-auto h-8 w-8 text-zinc-600" />
          <p className="text-sm font-medium">No generation records found</p>
          <Button asChild size="sm">
            <Link href="/workspace">Start a Generation</Link>
          </Button>
        </Card>
      ) : (
        <div className="space-y-3">
          {generations.map((gen) => (
            <Card
              key={gen.id}
              className="p-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="h-16 w-24 shrink-0 overflow-hidden rounded-md border border-border bg-zinc-950 flex items-center justify-center">
                  {gen.model?.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={gen.model.thumbnailUrl}
                      alt={gen.prompt ?? "Model thumbnail"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Box className="h-5 w-5 text-zinc-600" />
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <GenerationStatusBadge status={gen.status} />
                    <span className="text-xs font-mono text-zinc-400">{gen.type}</span>
                    <span className="text-xs font-mono text-zinc-500">· {gen.provider}</span>
                  </div>
                  <p className="text-sm font-medium text-zinc-100 truncate">
                    {gen.prompt || "Image-to-3D model"}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {new Date(gen.createdAt).toLocaleString()}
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
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteModelMutation.mutate(gen.model!.id)}
                      className="text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </>
                ) : (
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/workspace?generationId=${gen.id}`}>View Job</Link>
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
