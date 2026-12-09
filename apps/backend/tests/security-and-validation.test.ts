import { describe, expect, it } from "vitest";
import { assertProductionEnvSafety, env } from "../src/config/env.js";
import { enhancePromptText } from "../src/services/aiClientService.js";
import {
  generateResetToken,
  hashPassword,
  hashResetToken,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
} from "../src/services/authService.js";
import { calculateGenerationCost } from "../src/services/creditService.js";
import {
  sanitizeObjectKey,
  verifyLocalSignedSignature,
  buildSignedLocalReadUrl,
} from "../src/services/storageService.js";
import { inspectAndValidateImageBuffer } from "../src/utils/imageMagic.js";

function createFakePngHeader(width: number, height: number): Buffer {
  const buf = Buffer.alloc(32);
  // PNG magic
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  // IHDR chunk length & name
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

describe("Backend security, auth, storage, and image validation", () => {
  it("hashes and verifies passwords and JWT tokens", async () => {
    const hash = await hashPassword("StrongPass123");
    expect(hash).not.toBe("StrongPass123");
    expect(await verifyPassword("StrongPass123", hash)).toBe(true);
    expect(await verifyPassword("WrongPass123", hash)).toBe(false);

    const token = signAuthToken({ id: "user-1", email: "a@b.com", role: "user" });
    const decoded = verifyAuthToken(token);
    expect(decoded.id).toBe("user-1");
    expect(decoded.email).toBe("a@b.com");
  });

  it("generates and hashes password reset tokens deterministically", () => {
    const { rawToken, tokenHash } = generateResetToken();
    expect(rawToken.length).toBeGreaterThanOrEqual(32);
    expect(hashResetToken(rawToken)).toBe(tokenHash);
  });

  it("rejects path traversal in object keys and validates HMAC local signatures", () => {
    expect(() => sanitizeObjectKey("../secret.txt")).toThrow();
    expect(() => sanitizeObjectKey("uploads/../../etc/passwd")).toThrow();
    expect(sanitizeObjectKey("/uploads/u1/test.png")).toBe("uploads/u1/test.png");

    const signedUrl = new URL(buildSignedLocalReadUrl("uploads/u1/model.glb", 60));
    const key = signedUrl.searchParams.get("key")!;
    const expires = signedUrl.searchParams.get("expires")!;
    const sig = signedUrl.searchParams.get("sig")!;

    expect(verifyLocalSignedSignature(key, "read", expires, sig)).toBe(true);
    expect(verifyLocalSignedSignature("uploads/u2/model.glb", "read", expires, sig)).toBe(false);
    expect(verifyLocalSignedSignature(key, "read", String(Date.now() - 1000), sig)).toBe(false);
  });

  it("validates PNG magic bytes and dimension bounds", () => {
    const validPng = createFakePngHeader(512, 512);
    const detected = inspectAndValidateImageBuffer(validPng);
    expect(detected).toEqual({ mimeType: "image/png", width: 512, height: 512 });

    const tooSmallPng = createFakePngHeader(64, 64);
    expect(() => inspectAndValidateImageBuffer(tooSmallPng)).toThrow();

    const spoofedFile = Buffer.from("not actually a png file payload at all");
    expect(() => inspectAndValidateImageBuffer(spoofedFile)).toThrow();
  });

  it("computes consistent generation credit costs", () => {
    expect(calculateGenerationCost("trellis2", "standard")).toBe(10);
    expect(calculateGenerationCost("trellis2", "high")).toBe(15);
    expect(calculateGenerationCost("triposr", "draft")).toBe(3);
  });

  it("blocks insecure default secrets in production mode and enhances prompts", () => {
    expect(() =>
      assertProductionEnvSafety({ ...env, NODE_ENV: "production" })
    ).toThrow();
    expect(() =>
      assertProductionEnvSafety({
        ...env,
        NODE_ENV: "production",
        JWT_SECRET: "a".repeat(64),
        INTERNAL_AI_SERVICE_SECRET: "b".repeat(32),
      })
    ).not.toThrow();

    expect(enhancePromptText("vintage camera")).toContain("physically based PBR");
  });
});
