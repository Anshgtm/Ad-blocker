import { Router } from "express";
import {
  createProject,
  deleteProject,
  getProjectById,
  listProjects,
} from "../controllers/projectsController.js";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createProjectSchema } from "@platform/shared-validation";

export const projectsRouter = Router();

projectsRouter.use(requireAuth);
projectsRouter.post("/", validateBody(createProjectSchema), createProject);
projectsRouter.get("/", listProjects);
projectsRouter.get("/:id", getProjectById);
projectsRouter.delete("/:id", deleteProject);
