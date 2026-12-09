import dotenv from "dotenv";
import path from "node:path";
import { z } from "zod";

dotenv.config({ path: path.resolve(process.cwd(), "../../.env") });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  BACKEND_PUBLIC_URL: z.string().url().optional(),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  MONGODB_URI: z.string().min(1).default("mongodb://localhost:27017/meshforge_3d"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  JWT_SECRET: z.string().min(16).default("dev-only-change-before-production-secret-key"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  AI_ENGINE_URL: z.string().url().default("http://localhost:8000"),
  INTERNAL_AI_SERVICE_SECRET: z.string().min(8).default("dev-internal-secret"),
  S3_STORAGE_MODE: z.enum(["s3", "local"]).default("local"),
  LOCAL_STORAGE_DIR: z.string().default(".local-storage"),
  S3_ENDPOINT: z.string().default("http://localhost:9000"),
  S3_PUBLIC_ENDPOINT: z.string().default("http://localhost:9000"),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().default("meshforge-3d-assets"),
  S3_ACCESS_KEY_ID: z.string().default("minioadmin"),
  S3_SECRET_ACCESS_KEY: z.string().default("minioadmin"),
  DEFAULT_USER_CREDITS: z.coerce.number().int().nonnegative().default(100),
  GENERATION_TIMEOUT_MS: z.coerce.number().int().positive().default(600000),
});

export type EnvConfig = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid backend environment configuration:", parsed.error.flatten().fieldErrors);
  throw new Error("Backend environment validation failed");
}

export function assertProductionEnvSafety(config: EnvConfig): void {
  if (config.NODE_ENV !== "production") return;
  if (
    config.JWT_SECRET.includes("dev-only") ||
    config.JWT_SECRET.includes("replace-with") ||
    config.JWT_SECRET.length < 32
  ) {
    throw new Error("Unsafe JWT_SECRET configured for production environment");
  }
  if (
    config.INTERNAL_AI_SERVICE_SECRET.includes("dev-internal") ||
    config.INTERNAL_AI_SERVICE_SECRET.includes("replace-with") ||
    config.INTERNAL_AI_SERVICE_SECRET.length < 16
  ) {
    throw new Error("Unsafe INTERNAL_AI_SERVICE_SECRET configured for production environment");
  }
}

export const env = parsed.data;
