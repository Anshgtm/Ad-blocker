import { Router } from "express";
import multer from "multer";
import { MAX_IMAGE_UPLOAD_BYTES, presignUploadSchema } from "@platform/shared-validation";
import {
  directLocalUpload,
  presignUpload,
  serveSignedLocalObject,
} from "../controllers/uploadsController.js";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_UPLOAD_BYTES,
    files: 1,
  },
});

export const uploadsRouter = Router();

uploadsRouter.post("/presign", requireAuth, validateBody(presignUploadSchema), presignUpload);
uploadsRouter.post("/direct", requireAuth, upload.single("file"), directLocalUpload);
uploadsRouter.get("/local", serveSignedLocalObject);
