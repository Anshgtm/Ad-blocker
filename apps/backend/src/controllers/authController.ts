import type { NextFunction, Request, Response } from "express";
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from "@platform/shared-validation";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { UserModel } from "../models/User.js";
import {
  AUTH_COOKIE_NAME,
  generateResetToken,
  getAuthCookieOptions,
  hashPassword,
  hashResetToken,
  signAuthToken,
  verifyPassword,
} from "../services/authService.js";
import { toUserDto } from "../services/serializer.js";
import { AppError } from "../utils/AppError.js";

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as RegisterInput;
    const existing = await UserModel.findOne({ email: body.email });
    if (existing) {
      throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists");
    }

    const passwordHash = await hashPassword(body.password);
    const user = await UserModel.create({
      name: body.name,
      email: body.email,
      passwordHash,
      credits: env.DEFAULT_USER_CREDITS,
    });

    const token = signAuthToken({
      id: user._id.toString(),
      email: user.email,
      role: user.role,
    });

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    res.status(201).json({
      success: true,
      user: toUserDto(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as LoginInput;
    const user = await UserModel.findOne({ email: body.email }).select("+passwordHash");
    if (!user) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
    }

    const token = signAuthToken({
      id: user._id.toString(),
      email: user.email,
      role: user.role,
    });

    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    res.status(200).json({
      success: true,
      user: toUserDto(user),
    });
  } catch (err) {
    next(err);
  }
}

export function logout(_req: Request, res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    ...getAuthCookieOptions(),
    maxAge: undefined,
  });
  res.status(200).json({ success: true });
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, "UNAUTHORIZED", "Authentication required");
    }
    const user = await UserModel.findById(req.user.id);
    if (!user) {
      throw new AppError(401, "USER_NOT_FOUND", "Authenticated user no longer exists");
    }
    res.status(200).json({
      success: true,
      user: toUserDto(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as ForgotPasswordInput;
    const user = await UserModel.findOne({ email: body.email });

    if (!user) {
      res.status(200).json({
        success: true,
        message: "If an account exists for that email, reset instructions have been issued.",
      });
      return;
    }

    const { rawToken, tokenHash } = generateResetToken();
    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    logger.info({ userId: user._id.toString() }, "Password reset token generated");

    res.status(200).json({
      success: true,
      message: "Password reset instructions generated.",
      ...(env.NODE_ENV === "development" ? { devResetToken: rawToken } : {}),
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = req.body as ResetPasswordInput;
    const tokenHash = hashResetToken(body.token);

    const user = await UserModel.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select("+resetPasswordTokenHash +resetPasswordExpiresAt");

    if (!user) {
      throw new AppError(400, "INVALID_RESET_TOKEN", "Reset token is invalid or has expired");
    }

    user.passwordHash = await hashPassword(body.password);
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpiresAt = null;
    await user.save();

    res.status(200).json({
      success: true,
      message: "Password updated successfully. You may now sign in.",
    });
  } catch (err) {
    next(err);
  }
}
