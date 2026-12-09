"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Box, FolderPlus, Plus, Search, Trash2 } from "lucide-react";
import { createProjectSchema, type CreateProjectInput } from "@platform/shared-validation";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/States";
import { GenerationStatusBadge } from "@/components/workspace/GenerationStatusBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { authApi, extractApiErrorMessage, generationsApi, projectsApi } from "@/lib/api-client";

export default function DashboardPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [projectError, setProjectError] = useState<string | null>(null);

  const { data: meData } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => authApi.me(),
  });

  const { data: projectsData, isLoading: projectsLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: () => projectsApi.list(),
  });

  const { data: generationsData, isLoading: generationsLoading } = useQuery({
    queryKey: ["generations", { search, statusFilter, typeFilter }],
    queryFn: () =>
      generationsApi.list({
        limit: 12,
        search: search.trim() || undefined,
        status: statusFilter === "all" ? undefined : statusFilter,
        type: typeFilter === "all" ? undefined : typeFilter,
      }),
  });

  const projectForm = useForm<CreateProjectInput>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: { title: "", description: "" },
  });

  const createProjectMutation = useMutation({
    mutationFn: (input: CreateProjectInput) => projectsApi.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      projectForm.reset();
      setProjectError(null);
      setProjectDialogOpen(false);
    },
    onError: (err) => {
      setProjectError(extractApiErrorMessage(err, "Failed to create project"));
    },
  });

  const deleteProjectMutation = useMutation({
    mutationFn: (id: string) => projectsApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["generations"] });
    },
  });

  const user = meData?.user;
  const stats = generationsData?.stats;
  const projects = projectsData?.projects ?? [];
  const generations = generationsData?.generations ?? [];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#2B302B] pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#92978F]">
            Dashboard
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F5F5F0]">
            {user ? `${user.name} — Workspace` : "Workspace"}
          </h1>
          <p className="font-mono text-xs text-[#71776F]">
            {user?.email ?? ""} · {user?.credits ?? 0} credits available · {stats?.activeGenerations ?? 0} active jobs
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Dialog open={projectDialogOpen} onOpenChange={setProjectDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <FolderPlus className="h-4 w-4" />
                <span>New Project</span>
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Project</DialogTitle>
                <DialogDescription>
                  Group related Text-to-3D and Image-to-3D models into a folder.
                </DialogDescription>
              </DialogHeader>
              <form
                onSubmit={projectForm.handleSubmit((vals) => createProjectMutation.mutate(vals))}
                className="mt-4 space-y-4"
              >
                {projectError && <ErrorState message={projectError} />}
                <div className="space-y-1.5">
                  <Label htmlFor="project-title">Title</Label>
                  <Input
                    id="project-title"
                    placeholder="Sci-Fi Vehicles"
                    {...projectForm.register("title")}
                  />
                  {projectForm.formState.errors.title && (
                    <p className="text-[11px] text-[#EF4444]">
                      {projectForm.formState.errors.title.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="project-desc">Description</Label>
                  <Textarea
                    id="project-desc"
                    placeholder="Concept cars and hard-surface props..."
                    {...projectForm.register("description")}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={createProjectMutation.isPending}>
                  {createProjectMutation.isPending ? "Creating..." : "Create Project"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>

          <Button asChild size="sm">
            <Link href="/workspace">
              <Plus className="h-4 w-4" />
              <span>New 3D Generation</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Compact Account & Queue Strip */}
      <div className="grid grid-cols-2 divide-x divide-[#2B302B] rounded-md border border-[#2B302B] bg-[#171917] sm:grid-cols-4">
        <div className="p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#71776F]">Total Assets</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#F5F5F0]">
            {stats?.totalGenerations ?? "—"}
          </p>
        </div>
        <div className="p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#71776F]">Completed</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#F5F5F0]">
            {stats?.completedGenerations ?? "—"}
          </p>
        </div>
        <div className="p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#71776F]">Projects</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#F5F5F0]">{projects.length}</p>
        </div>
        <div className="p-4">
          <p className="font-mono text-[10px] uppercase tracking-wider text-[#71776F]">Credits Used</p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#F5F5F0]">
            {stats?.creditsUsedTotal ?? "—"}
          </p>
        </div>
      </div>

      {/* Projects */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F5F5F0]">Projects</h2>
          <span className="font-mono text-[11px] text-[#71776F]">{projects.length} total</span>
        </div>

        {projectsLoading ? (
          <LoadingState label="Loading projects" />
        ) : projects.length === 0 ? (
          <EmptyState
            title="No projects yet"
            description="Create a project folder to organize generated models by scene or product."
          />
        ) : (
          <div className="divide-y divide-[#2B302B] rounded-md border border-[#2B302B] bg-[#171917]">
            {projects.map((project) => (
              <div
                key={project.id}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#F5F5F0] truncate">{project.title}</p>
                  <p className="text-xs text-[#92978F] truncate">
                    {project.description || "No description"}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-[11px] text-[#71776F]">
                    {new Date(project.createdAt).toLocaleDateString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteProjectMutation.mutate(project.id)}
                    aria-label="Delete project"
                    className="rounded p-1.5 text-[#71776F] hover:bg-[#222622] hover:text-[#EF4444] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Generations */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-[#F5F5F0]">Recent Generations</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#71776F]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search prompts..."
                className="h-8 pl-8 text-xs"
              />
            </div>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-8 w-[132px] text-xs">
                <SelectValue placeholder="Mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modes</SelectItem>
                <SelectItem value="text-to-3d">Text-to-3D</SelectItem>
                <SelectItem value="image-to-3d">Image-to-3D</SelectItem>
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-8 w-[132px] text-xs">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="queued">Queued</SelectItem>
                <SelectItem value="generating">Generating</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {generationsLoading ? (
          <LoadingState label="Loading recent generations" />
        ) : generations.length === 0 ? (
          <EmptyState
            title="No generations found"
            description="Open the 3D workspace to generate a new model from text or an image."
            action={
              <Button asChild size="sm">
                <Link href="/workspace">Open Workspace</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {generations.map((gen) => (
              <div
                key={gen.id}
                className="flex flex-col justify-between overflow-hidden rounded-md border border-[#2B302B] bg-[#171917]"
              >
                <div className="aspect-video border-b border-[#2B302B] bg-[#101110] flex items-center justify-center overflow-hidden">
                  {gen.model?.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={gen.model.thumbnailUrl}
                      alt={gen.prompt ?? "Generated 3D preview"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-[#71776F]">
                      <Box className="h-5 w-5" />
                      <span className="font-mono text-[11px]">{gen.stage}</span>
                    </div>
                  )}
                </div>

                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <GenerationStatusBadge status={gen.status} />
                    <span className="font-mono text-[11px] text-[#71776F]">{gen.provider}</span>
                  </div>
                  <p className="text-xs text-[#F5F5F0] line-clamp-2">
                    {gen.prompt || "Image-to-3D reconstruction"}
                  </p>
                  <div className="flex items-center justify-between border-t border-[#2B302B] pt-3">
                    <span className="font-mono text-[10px] text-[#71776F]">
                      {new Date(gen.createdAt).toLocaleDateString()}
                    </span>
                    {gen.model ? (
                      <Button asChild size="sm" variant="secondary" className="h-7 text-xs">
                        <Link href={`/models/${gen.model.id}`}>Inspect 3D</Link>
                      </Button>
                    ) : (
                      <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                        <Link href={`/workspace?generationId=${gen.id}`}>Open Job</Link>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
