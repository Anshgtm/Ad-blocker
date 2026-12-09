import { Router } from "express";
import {
  createGenerationSchema,
  listGenerationsQuerySchema,
} from "@platform/shared-validation";
import {
  cancelGeneration,
  createGeneration,
  getGenerationById,
  listGenerations,
  retryGeneration,
} from "../controllers/generationsController.js";
import { requireAuth } from "../middleware/auth.js";
import { generationRateLimiter } from "../middleware/rateLimiter.js";
import { validateBody, validateQuery } from "../middleware/validate.js";

export const generationsRouter = Router();

generationsRouter.use(requireAuth);
generationsRouter.post(
  "/",
  generationRateLimiter,
  validateBody(createGenerationSchema),
  createGeneration
);
generationsRouter.get("/", validateQuery(listGenerationsQuerySchema), listGenerations);
generationsRouter.get("/:id", getGenerationById);
generationsRouter.post("/:id/cancel", cancelGeneration);
generationsRouter.post("/:id/retry", generationRateLimiter, retryGeneration);
