import type { NextFunction, Request, Response } from "express";
import type { CreateProjectInput } from "@platform/shared-validation";
import { GenerationModel } from "../models/Generation.js";
import { ProjectModel } from "../models/Project.js";
import { toGenerationDto, toProjectDto } from "../services/serializer.js";
import { AppError } from "../utils/AppError.js";

export async function createProject(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as CreateProjectInput;
    const project = await ProjectModel.create({
      userId: req.user!.id,
      title: body.title,
      description: body.description ?? "",
    });
    res.status(201).json({
      success: true,
      project: toProjectDto(project),
    });
  } catch (err) {
    next(err);
  }
}

export async function listProjects(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const projects = await ProjectModel.find({ userId: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(100);
    res.status(200).json({
      success: true,
      projects: projects.map(toProjectDto),
    });
  } catch (err) {
    next(err);
  }
}

export async function getProjectById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const project = await ProjectModel.findOne({
      _id: req.params.id,
      userId: req.user!.id,
    });
    if (!project) {
      throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found");
    }

    const generations = await GenerationModel.find({
      projectId: project._id,
      userId: req.user!.id,
    })
      .sort({ createdAt: -1 })
      .limit(50);

    const generationDtos = await Promise.all(generations.map((g) => toGenerationDto(g)));

    res.status(200).json({
      success: true,
      project: toProjectDto(project),
      generations: generationDtos,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteProject(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const deleted = await ProjectModel.findOneAndDelete({
      _id: req.params.id,
      userId: req.user!.id,
    });
    if (!deleted) {
      throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found");
    }

    await GenerationModel.updateMany(
      { projectId: deleted._id, userId: req.user!.id },
      { $set: { projectId: null } }
    );

    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
}
