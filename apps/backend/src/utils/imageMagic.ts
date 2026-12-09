import { MAX_IMAGE_DIMENSION, MIN_IMAGE_DIMENSION } from "@platform/shared-validation";
import { AppError } from "./AppError.js";

export interface DetectedImageInfo {
  mimeType: "image/png" | "image/jpeg" | "image/webp";
  width: number;
  height: number;
}

function readJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff) break;
    const marker = buf[offset + 1];
    if (marker === undefined) break;
    // Skip padding FF bytes
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    // Start of frame markers (SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15)
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof && offset + 8 < buf.length) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return { width, height };
    }
    if (offset + 3 >= buf.length) break;
    const blockLen = buf.readUInt16BE(offset + 2);
    if (blockLen < 2) break;
    offset += 2 + blockLen;
  }
  return null;
}

function readWebpDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30) return null;
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8X" && buf.length >= 30) {
    const width = 1 + (buf[24]! | (buf[25]! << 8) | (buf[26]! << 16));
    const height = 1 + (buf[27]! | (buf[28]! << 8) | (buf[29]! << 16));
    return { width, height };
  }
  if (chunk === "VP8 " && buf.length >= 30) {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { width, height };
  }
  if (chunk === "VP8L" && buf.length >= 25) {
    const b0 = buf[21]!;
    const b1 = buf[22]!;
    const b2 = buf[23]!;
    const b3 = buf[24]!;
    const width = 1 + (((b1 & 0x3f) << 8) | b0);
    const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    return { width, height };
  }
  return null;
}

export function inspectAndValidateImageBuffer(buf: Buffer): DetectedImageInfo {
  if (buf.length < 24) {
    throw new AppError(400, "INVALID_IMAGE", "Uploaded file is too small to be a valid image");
  }

  let mimeType: DetectedImageInfo["mimeType"] | null = null;
  let dims: { width: number; height: number } | null = null;

  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    mimeType = "image/png";
    dims = {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  } else if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    mimeType = "image/jpeg";
    dims = readJpegDimensions(buf);
  } else if (
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    mimeType = "image/webp";
    dims = readWebpDimensions(buf);
  }

  if (!mimeType || !dims) {
    throw new AppError(
      400,
      "UNSUPPORTED_IMAGE_FORMAT",
      "Uploaded file failed magic-byte validation. Only valid PNG, JPG, JPEG, and WEBP images are supported."
    );
  }

  if (
    dims.width < MIN_IMAGE_DIMENSION ||
    dims.height < MIN_IMAGE_DIMENSION ||
    dims.width > MAX_IMAGE_DIMENSION ||
    dims.height > MAX_IMAGE_DIMENSION
  ) {
    throw new AppError(
      400,
      "INVALID_IMAGE_DIMENSIONS",
      `Image dimensions (${dims.width}x${dims.height}) must be between ${MIN_IMAGE_DIMENSION}px and ${MAX_IMAGE_DIMENSION}px`
    );
  }

  return { mimeType, width: dims.width, height: dims.height };
}
