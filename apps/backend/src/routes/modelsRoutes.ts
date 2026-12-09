import { Router } from "express";
import {
  deleteModel,
  downloadModel,
  getModelById,
} from "../controllers/modelsController.js";
import { requireAuth } from "../middleware/auth.js";

export const modelsRouter = Router();

modelsRouter.use(requireAuth);
modelsRouter.get("/:id", getModelById);
modelsRouter.get("/:id/download", downloadModel);
modelsRouter.delete("/:id", deleteModel);
