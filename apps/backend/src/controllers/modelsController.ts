import type { NextFunction, Request, Response } from "express";
import type { ModelFormat } from "@platform/shared-types";
import { modelFormatSchema } from "@platform/shared-validation";
import { GeneratedModelDoc } from "../models/Model.js";
import { toModelDto } from "../services/serializer.js";
import { createSignedDownloadUrl, deleteObject } from "../services/storageService.js";
import { AppError } from "../utils/AppError.js";

export async function getModelById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const model = await GeneratedModelDoc.findOne({
      _id: req.params.id,
      userId: req.user!.id,
    });
    if (!model) {
      throw new AppError(404, "MODEL_NOT_FOUND", "3D model not found");
    }

    const dto = await toModelDto(model);
    const viewUrl = await createSignedDownloadUrl(model.fileUrl, { ttlSeconds: 3600 });

    res.status(200).json({
      success: true,
      model: dto,
      viewUrl,
    });
  } catch (err) {
    next(err);
  }
}

export async function downloadModel(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const model = await GeneratedModelDoc.findOne({
      _id: req.params.id,
      userId: req.user!.id,
    });
    if (!model) {
      throw new AppError(404, "MODEL_NOT_FOUND", "3D model not found");
    }

    const requestedFormat = (
      typeof req.query.format === "string" ? req.query.format : model.format
    ) as ModelFormat;
    const formatParse = modelFormatSchema.safeParse(requestedFormat);
    if (!formatParse.success) {
      throw new AppError(400, "INVALID_FORMAT", "Unsupported export format requested");
    }

    const fmt = formatParse.data;
    const objectKey = model.exports?.[fmt];
    if (!objectKey) {
      throw new AppError(
        400,
        "FORMAT_NOT_AVAILABLE",
        `Format ${fmt.toUpperCase()} was not produced by the pipeline for this model`
      );
    }

    const fileName = `meshforge-${model._id.toString().slice(-8)}.${fmt}`;
    const downloadUrl = await createSignedDownloadUrl(objectKey, {
      ttlSeconds: 300,
      downloadFileName: fileName,
    });

    res.status(200).json({
      success: true,
      downloadUrl,
      fileName,
      format: fmt,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteModel(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const model = await GeneratedModelDoc.findOneAndDelete({
      _id: req.params.id,
      userId: req.user!.id,
    });
    if (!model) {
      throw new AppError(404, "MODEL_NOT_FOUND", "3D model not found");
    }

    await Promise.all([
      deleteObject(model.fileUrl),
      deleteObject(model.originalFileUrl),
      deleteObject(model.thumbnailUrl),
      deleteObject(model.exports?.gltf),
      deleteObject(model.exports?.obj),
    ]);

    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
}
