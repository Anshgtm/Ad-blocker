import { z } from "zod";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export const MAX_IMAGE_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB
export const MIN_IMAGE_DIMENSION = 128;
export const MAX_IMAGE_DIMENSION = 4096;

export const generationTypeSchema = z.enum(["text-to-3d", "image-to-3d"]);

export const aiProviderSchema = z.enum([
  "trellis2",
  "hunyuan21",
  "triposr",
  "trellis-text",
  "txt2img-flux-trellis2",
  "txt2img-flux-triposr",
  "hunyuan21-text",
  "dev-mock",
]);

export const generationQualitySchema = z.enum(["draft", "standard", "high"]);

export const modelFormatSchema = z.enum(["glb", "gltf", "obj"]);

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name cannot exceed 80 characters"),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password cannot exceed 128 characters")
    .regex(/[A-Z]/, "Password must include at least one uppercase letter")
    .regex(/[a-z]/, "Password must include at least one lowercase letter")
    .regex(/[0-9]/, "Password must include at least one number"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, "Invalid reset token"),
  password: registerSchema.shape.password,
});

export const createProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Project title is required")
    .max(120, "Project title cannot exceed 120 characters"),
  description: z
    .string()
    .trim()
    .max(500, "Project description cannot exceed 500 characters")
    .optional()
    .default(""),
});

export const presignUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(200),
  contentType: z.enum(ALLOWED_IMAGE_MIME_TYPES),
  fileSize: z
    .number()
    .int()
    .positive()
    .max(MAX_IMAGE_UPLOAD_BYTES, "Image exceeds 15 MB maximum limit"),
  width: z
    .number()
    .int()
    .min(MIN_IMAGE_DIMENSION, `Image width must be at least ${MIN_IMAGE_DIMENSION}px`)
    .max(MAX_IMAGE_DIMENSION, `Image width cannot exceed ${MAX_IMAGE_DIMENSION}px`),
  height: z
    .number()
    .int()
    .min(MIN_IMAGE_DIMENSION, `Image height must be at least ${MIN_IMAGE_DIMENSION}px`)
    .max(MAX_IMAGE_DIMENSION, `Image height cannot exceed ${MAX_IMAGE_DIMENSION}px`),
});

export const multiViewInputSchema = z.object({
  url: z.string().trim().min(1),
  viewAngle: z.string().trim().min(1).max(40),
});

export const createGenerationSchema = z
  .object({
    projectId: z.string().trim().min(1).optional(),
    type: generationTypeSchema,
    prompt: z
      .string()
      .trim()
      .max(1000, "Prompt cannot exceed 1000 characters")
      .optional(),
    imageUrl: z.string().trim().min(1).optional(),
    inputImages: z.array(multiViewInputSchema).max(8).optional(),
    provider: aiProviderSchema,
    quality: generationQualitySchema.default("standard"),
    outputFormat: modelFormatSchema.default("glb"),
    removeBackground: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.type === "text-to-3d") {
      if (!data.prompt || data.prompt.trim().length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["prompt"],
          message: "Please enter a descriptive prompt of at least 4 characters for Text-to-3D",
        });
      }
    }
    if (data.type === "image-to-3d") {
      if (!data.imageUrl && (!data.inputImages || data.inputImages.length === 0)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["imageUrl"],
          message: "Please upload an image for Image-to-3D generation",
        });
      }
    }
  });

export const listGenerationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  type: generationTypeSchema.optional(),
  status: z
    .enum([
      "queued",
      "started",
      "preprocessing",
      "generating",
      "postprocessing",
      "completed",
      "failed",
      "cancelled",
    ])
    .optional(),
  provider: aiProviderSchema.optional(),
  projectId: z.string().trim().optional(),
  search: z.string().trim().max(200).optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type PresignUploadInput = z.infer<typeof presignUploadSchema>;
export type CreateGenerationInput = z.infer<typeof createGenerationSchema>;
export type ListGenerationsQuery = z.infer<typeof listGenerationsQuerySchema>;
