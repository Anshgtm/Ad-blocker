import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

const disabledInTests = () => env.NODE_ENV === "test";

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  skip: disabledInTests,
  message: {
    success: false,
    error: { code: "RATE_LIMITED", message: "Too many requests, please try again shortly" },
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  skip: disabledInTests,
  message: {
    success: false,
    error: { code: "AUTH_RATE_LIMITED", message: "Too many authentication attempts" },
  },
});

export const generationRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  skip: disabledInTests,
  message: {
    success: false,
    error: { code: "GENERATION_RATE_LIMITED", message: "Generation queue rate limit exceeded" },
  },
});
