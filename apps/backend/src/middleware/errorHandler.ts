import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/AppError.js";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: err.issues[0]?.message ?? "Validation failed",
        details: err.flatten(),
      },
    });
    return;
  }

  if (err && typeof err === "object" && "name" in err) {
    const errName = (err as { name: string }).name;
    if (errName === "CastError") {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_IDENTIFIER",
          message: "Invalid resource identifier format",
        },
      });
      return;
    }
    if (errName === "MulterError") {
      res.status(400).json({
        success: false,
        error: {
          code: "UPLOAD_ERROR",
          message: (err as unknown as Error).message,
        },
      });
      return;
    }
  }

  logger.error({ err }, "Unhandled server error");
  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected internal error occurred",
    },
  });
}
