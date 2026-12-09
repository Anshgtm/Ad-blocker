import crypto from "node:crypto";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import type { PresignUploadInput } from "@platform/shared-validation";
import {
  buildSignedLocalReadUrl,
  createSignedUploadUrl,
  readLocalObject,
  sanitizeObjectKey,
  verifyLocalSignedSignature,
  writeLocalObject,
} from "../services/storageService.js";
import { AppError } from "../utils/AppError.js";
import { inspectAndValidateImageBuffer } from "../utils/imageMagic.js";

const EXT_BY_MIME: Record<PresignUploadInput["contentType"], string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

const CONTENT_TYPE_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".obj": "text/plain; charset=utf-8",
};

export async function presignUpload(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as PresignUploadInput;
    const ext = EXT_BY_MIME[body.contentType];
    const objectKey = `uploads/${req.user!.id}/${crypto.randomUUID()}.${ext}`;
    const signed = await createSignedUploadUrl({
      objectKey,
      contentType: body.contentType,
      ttlSeconds: 600,
    });

    res.status(200).json({
      success: true,
      objectKey,
      uploadUrl: signed.uploadUrl,
      uploadMode: signed.uploadMode,
      publicPreviewUrl: signed.previewUrl,
    });
  } catch (err) {
    next(err);
  }
}

export async function directLocalUpload(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.file) {
      throw new AppError(400, "FILE_REQUIRED", "Image file is required");
    }

    const detected = inspectAndValidateImageBuffer(req.file.buffer);
    const requestedKey =
      typeof req.body?.objectKey === "string" ? sanitizeObjectKey(req.body.objectKey) : null;

    const ext = EXT_BY_MIME[detected.mimeType];
    const expectedPrefix = `uploads/${req.user!.id}/`;
    const objectKey =
      requestedKey && requestedKey.startsWith(expectedPrefix)
        ? requestedKey
        : `${expectedPrefix}${crypto.randomUUID()}.${ext}`;

    await writeLocalObject(objectKey, req.file.buffer);

    res.status(201).json({
      success: true,
      objectKey,
      width: detected.width,
      height: detected.height,
      mimeType: detected.mimeType,
      publicPreviewUrl: buildSignedLocalReadUrl(objectKey, 3600),
    });
  } catch (err) {
    next(err);
  }
}

export async function serveSignedLocalObject(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const key = String(req.query.key ?? "");
    const expires = String(req.query.expires ?? "");
    const sig = String(req.query.sig ?? "");
    const download = typeof req.query.download === "string" ? req.query.download : null;

    if (!key || !expires || !sig || !verifyLocalSignedSignature(key, "read", expires, sig)) {
      throw new AppError(403, "INVALID_SIGNATURE", "Signed URL is invalid or expired");
    }

    const safeKey = sanitizeObjectKey(key);
    const data = await readLocalObject(safeKey);
    const ext = path.extname(safeKey).toLowerCase();
    const contentType = CONTENT_TYPE_BY_EXT[ext] ?? "application/octet-stream";

    res.setHeader("Content-Type", contentType);
    if (download) {
      const safeFilename = path.basename(download).replace(/[^a-zA-Z0-9._-]/g, "_");
      res.setHeader("Content-Disposition", `attachment; filename="${safeFilename}"`);
    }
    res.status(200).send(data);
  } catch (err) {
    next(err);
  }
}
