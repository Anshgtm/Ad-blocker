import { Router } from "express";
import { listProviders } from "../controllers/providersController.js";
import { requireAuth } from "../middleware/auth.js";

export const providersRouter = Router();

providersRouter.get("/", requireAuth, listProviders);
