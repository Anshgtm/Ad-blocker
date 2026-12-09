import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

const s3Client =
  env.S3_STORAGE_MODE === "s3"
    ? new S3Client({
        region: env.S3_REGION,
        endpoint: env.S3_ENDPOINT,
        forcePathStyle: true,
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY,
        },
      })
    : null;

function resolveLocalRoot(): string {
  return path.resolve(process.cwd(), "../../", env.LOCAL_STORAGE_DIR);
}

export function sanitizeObjectKey(key: string): string {
  const normalized = key.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..") || normalized.includes("\0")) {
    throw new AppError(400, "INVALID_OBJECT_KEY", "Invalid storage object key");
  }
  return normalized;
}

export function resolveSafeLocalPath(objectKey: string): string {
  const safeKey = sanitizeObjectKey(objectKey);
  const root = resolveLocalRoot();
  const fullPath = path.resolve(root, safeKey);
  if (!fullPath.startsWith(root + path.sep) && fullPath !== root) {
    throw new AppError(400, "INVALID_OBJECT_KEY", "Path traversal rejected");
  }
  return fullPath;
}

function signLocalUrlToken(objectKey: string, action: "read" | "write", expiresAt: number): string {
  const payload = `${action}:${objectKey}:${expiresAt}`;
  return crypto
    .createHmac("sha256", env.JWT_SECRET)
    .update(payload)
    .digest("hex");
}

export function verifyLocalSignedSignature(
  objectKey: string,
  action: "read" | "write",
  expiresAtStr: string,
  signature: string
): boolean {
  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) {
    return false;
  }
  const expected = signLocalUrlToken(sanitizeObjectKey(objectKey), action, expiresAt);
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function buildSignedLocalReadUrl(objectKey: string, ttlSeconds = 900): string {
  const safeKey = sanitizeObjectKey(objectKey);
  const expiresAt = Date.now() + ttlSeconds * 1000;
  const sig = signLocalUrlToken(safeKey, "read", expiresAt);
  const params = new URLSearchParams({
    key: safeKey,
    expires: String(expiresAt),
    sig,
  });
  const baseUrl = env.BACKEND_PUBLIC_URL ?? `http://localhost:${env.PORT}`;
  return `${baseUrl}/api/uploads/local?${params.toString()}`;
}

export async function createSignedUploadUrl(params: {
  objectKey: string;
  contentType: string;
  ttlSeconds?: number;
}): Promise<{ uploadUrl: string; uploadMode: "presigned-put" | "multipart-proxy"; previewUrl: string }> {
  const safeKey = sanitizeObjectKey(params.objectKey);
  const ttl = params.ttlSeconds ?? 600;

  if (env.S3_STORAGE_MODE === "s3" && s3Client) {
    const command = new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: safeKey,
      ContentType: params.contentType,
    });
    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: ttl });
    const previewUrl = await createSignedDownloadUrl(safeKey, { ttlSeconds: 3600 });
    return { uploadUrl, uploadMode: "presigned-put", previewUrl };
  }

  return {
    uploadUrl: "/api/uploads/direct",
    uploadMode: "multipart-proxy",
    previewUrl: buildSignedLocalReadUrl(safeKey, 3600),
  };
}

export async function createSignedDownloadUrl(
  objectKey: string,
  options?: { ttlSeconds?: number; downloadFileName?: string }
): Promise<string> {
  const safeKey = sanitizeObjectKey(objectKey);
  const ttl = options?.ttlSeconds ?? 900;

  if (env.S3_STORAGE_MODE === "s3" && s3Client) {
    const command = new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: safeKey,
      ResponseContentDisposition: options?.downloadFileName
        ? `attachment; filename="${options.downloadFileName}"`
        : undefined,
    });
    return getSignedUrl(s3Client, command, { expiresIn: ttl });
  }

  const expiresAt = Date.now() + ttl * 1000;
  const sig = signLocalUrlToken(safeKey, "read", expiresAt);
  const query = new URLSearchParams({
    key: safeKey,
    expires: String(expiresAt),
    sig,
  });
  if (options?.downloadFileName) {
    query.set("download", options.downloadFileName);
  }
  const baseUrl = env.BACKEND_PUBLIC_URL ?? `http://localhost:${env.PORT}`;
  return `${baseUrl}/api/uploads/local?${query.toString()}`;
}

export async function writeLocalObject(objectKey: string, data: Buffer): Promise<void> {
  const fullPath = resolveSafeLocalPath(objectKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, data);
}

export async function readLocalObject(objectKey: string): Promise<Buffer> {
  const fullPath = resolveSafeLocalPath(objectKey);
  return fs.readFile(fullPath);
}

export async function objectExists(objectKey: string): Promise<boolean> {
  const safeKey = sanitizeObjectKey(objectKey);
  if (env.S3_STORAGE_MODE === "s3" && s3Client) {
    try {
      await s3Client.send(
        new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: safeKey })
      );
      return true;
    } catch {
      return false;
    }
  }

  try {
    await fs.access(resolveSafeLocalPath(safeKey));
    return true;
  } catch {
    return false;
  }
}

export async function deleteObject(objectKey: string | null | undefined): Promise<void> {
  if (!objectKey) return;
  const safeKey = sanitizeObjectKey(objectKey);
  if (env.S3_STORAGE_MODE === "s3" && s3Client) {
    await s3Client.send(
      new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: safeKey })
    );
    return;
  }

  try {
    await fs.unlink(resolveSafeLocalPath(safeKey));
  } catch {
    // Ignore already-deleted local files
  }
}
