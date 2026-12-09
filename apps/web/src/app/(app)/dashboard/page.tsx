"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Box,
  Coins,
  FolderPlus,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { createProjectSchema, type CreateProjectInput } from "@platform/shared-validation";
import { GenerationStatusBadge } from "@/components/workspace/GenerationStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Skeleton } from "@/components/ui/skeleton";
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-emerald-400">
            Studio Overview
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-50">
            Welcome back{user ? `, ${user.name}` : ""}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Manage 3D generation jobs, project workspaces, and exported PBR assets.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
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
                  Organize related Text-to-3D and Image-to-3D assets inside a project folder.
                </DialogDescription>
              </DialogHeader>
              <form
                onSubmit={projectForm.handleSubmit((vals) => createProjectMutation.mutate(vals))}
                className="mt-4 space-y-4"
              >
                {projectError && (
                  <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    {projectError}
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="project-title">Title</Label>
                  <Input
                    id="project-title"
                    placeholder="Sci-Fi Vehicles"
                    {...projectForm.register("title")}
                  />
                  {projectForm.formState.errors.title && (
                    <p className="text-[11px] text-red-400">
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
              <span>Create New 3D Model</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats + User Profile */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Generations</CardDescription>
            <CardTitle className="text-2xl font-mono">
              {stats ? stats.totalGenerations : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-500 flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-emerald-400" />
            <span>{stats ? `${stats.completedGenerations} completed` : "Loading stats"}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Jobs</CardDescription>
            <CardTitle className="text-2xl font-mono">
              {stats ? stats.activeGenerations : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-500 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>Queued & running on GPU</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Remaining Credits</CardDescription>
            <CardTitle className="text-2xl font-mono">
              {user ? user.credits : "—"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-500 flex items-center gap-1.5">
            <Coins className="h-3.5 w-3.5 text-emerald-400" />
            <span>{stats ? `${stats.creditsUsedTotal} used lifetime` : "Metered usage"}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Studio Profile</CardDescription>
            <CardTitle className="text-sm truncate">{user?.email ?? "—"}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-zinc-400 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5">
              <UserIcon className="h-3.5 w-3.5 text-zinc-400" />
              <span>{user?.role ?? "user"}</span>
            </span>
            <Badge variant="outline">{projects.length} projects</Badge>
          </CardContent>
        </Card>
      </div>

      {/* Projects Row */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">Projects</h2>
          <span className="text-xs text-zinc-500">{projects.length} total</span>
        </div>

        {projectsLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : projects.length === 0 ? (
          <Card className="p-6 text-center text-xs text-muted-foreground">
            No projects yet. Create a project folder to organize your 3D assets.
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {projects.map((project) => (
              <Card key={project.id} className="flex items-start justify-between p-4">
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium text-zinc-100 truncate">{project.title}</p>
                  <p className="text-xs text-zinc-400 line-clamp-2">
                    {project.description || "No description"}
                  </p>
                  <p className="text-[11px] font-mono text-zinc-500">
                    {new Date(project.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => deleteProjectMutation.mutate(project.id)}
                  title="Delete Project"
                  className="text-zinc-500 hover:text-red-400 shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Search & Recent Generations */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-zinc-100">Recent Generations</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search prompts..."
                className="h-8 pl-8 text-xs"
              />
            </div>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-8 w-[135px] text-xs">
                <SelectValue placeholder="Mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Modes</SelectItem>
                <SelectItem value="text-to-3d">Text-to-3D</SelectItem>
                <SelectItem value="image-to-3d">Image-to-3D</SelectItem>
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-8 w-[135px] text-xs">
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        ) : generations.length === 0 ? (
          <Card className="p-10 text-center space-y-3">
            <Box className="mx-auto h-8 w-8 text-zinc-600" />
            <p className="text-sm font-medium text-zinc-200">No generations match your filters</p>
            <p className="text-xs text-muted-foreground">
              Launch the studio to generate your first Text-to-3D or Image-to-3D asset.
            </p>
            <Button asChild size="sm">
              <Link href="/workspace">Open 3D Workspace</Link>
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {generations.map((gen) => (
              <Card key={gen.id} className="overflow-hidden flex flex-col justify-between">
                <div className="aspect-video bg-zinc-950 border-b border-border flex items-center justify-center overflow-hidden">
                  {gen.model?.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={gen.model.thumbnailUrl}
                      alt={gen.prompt ?? "Generated 3D preview"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-zinc-600">
                      <Box className="h-6 w-6" />
                      <span className="text-[11px] font-mono">{gen.stage}</span>
                    </div>
                  )}
                </div>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <GenerationStatusBadge status={gen.status} />
                    <span className="font-mono text-[11px] text-zinc-500">{gen.provider}</span>
                  </div>
                  <p className="text-xs text-zinc-200 line-clamp-2">
                    {gen.prompt || "Image-to-3D reconstruction"}
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-zinc-500">
                      {new Date(gen.createdAt).toLocaleString()}
                    </span>
                    {gen.model ? (
                      <Button asChild size="sm" variant="secondary" className="h-7 text-xs">
                        <Link href={`/models/${gen.model.id}`}>Open 3D</Link>
                      </Button>
                    ) : (
                      <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                        <Link href={`/workspace?generationId=${gen.id}`}>Inspect</Link>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
