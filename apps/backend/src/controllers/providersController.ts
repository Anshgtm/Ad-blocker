import type { NextFunction, Request, Response } from "express";
import { fetchAiProvidersStatus } from "../services/aiClientService.js";

export async function listProviders(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const status = await fetchAiProvidersStatus();
    res.status(200).json({
      success: true,
      aiEngineReachable: status.aiEngineReachable,
      providers: status.providers,
    });
  } catch (err) {
    next(err);
  }
}
