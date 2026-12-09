import type {
  GenerationDto,
  ModelDto,
  ProjectDto,
  UserDto,
} from "@platform/shared-types";
import type { IGeneration } from "../models/Generation.js";
import type { IGeneratedModel } from "../models/Model.js";
import type { IProject } from "../models/Project.js";
import type { IUser } from "../models/User.js";
import { createSignedDownloadUrl } from "./storageService.js";

export function toUserDto(user: IUser): UserDto {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    credits: user.credits,
    role: user.role,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toProjectDto(project: IProject): ProjectDto {
  return {
    id: project._id.toString(),
    userId: project.userId.toString(),
    title: project.title,
    description: project.description,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

export async function toModelDto(model: IGeneratedModel): Promise<ModelDto> {
  const thumbnailSigned = model.thumbnailUrl
    ? await createSignedDownloadUrl(model.thumbnailUrl, { ttlSeconds: 3600 })
    : null;

  return {
    id: model._id.toString(),
    generationId: model.generationId.toString(),
    fileUrl: model.fileUrl,
    originalFileUrl: model.originalFileUrl,
    exports: model.exports,
    supportedFormats: model.supportedFormats,
    thumbnailUrl: thumbnailSigned,
    format: model.format,
    fileSize: model.fileSize,
    polygonCount: model.polygonCount,
    textureInformation: model.textureInformation,
    metadata: model.metadata,
    createdAt: model.createdAt.toISOString(),
  };
}

export async function toGenerationDto(
  gen: IGeneration,
  model?: IGeneratedModel | null
): Promise<GenerationDto> {
  const inputImageSigned = gen.inputImageUrl
    ? await createSignedDownloadUrl(gen.inputImageUrl, { ttlSeconds: 3600 })
    : null;
  const intermediateImageSigned = gen.intermediateImageUrl
    ? await createSignedDownloadUrl(gen.intermediateImageUrl, { ttlSeconds: 3600 })
    : null;

  return {
    id: gen._id.toString(),
    userId: gen.userId.toString(),
    projectId: gen.projectId ? gen.projectId.toString() : null,
    type: gen.type,
    strategy: gen.strategy,
    prompt: gen.prompt,
    enhancedPrompt: gen.enhancedPrompt,
    provider: gen.provider,
    quality: gen.quality,
    requestedFormat: gen.requestedFormat,
    removeBackground: gen.removeBackground,
    status: gen.status,
    stage: gen.stage,
    progress: gen.progress,
    error: gen.error ?? null,
    inputImageUrl: inputImageSigned,
    inputImages: gen.inputImages ?? [],
    intermediateImageUrl: intermediateImageSigned,
    isMock: gen.isMock,
    model: model ? await toModelDto(model) : null,
    createdAt: gen.createdAt.toISOString(),
    startedAt: gen.startedAt ? gen.startedAt.toISOString() : null,
    completedAt: gen.completedAt ? gen.completedAt.toISOString() : null,
  };
}
