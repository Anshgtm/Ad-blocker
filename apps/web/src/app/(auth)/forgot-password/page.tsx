"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Box } from "lucide-react";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordInput,
  type ResetPasswordInput,
} from "@platform/shared-validation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi, extractApiErrorMessage } from "@/lib/api-client";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"request" | "reset">("request");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requestForm = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const resetForm = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
  });

  const handleRequest = async (values: ForgotPasswordInput) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await authApi.forgotPassword(values);
      setStatusMessage(
        res.devResetToken
          ? `${res.message} (Dev token: ${res.devResetToken})`
          : res.message
      );
      if (res.devResetToken) {
        resetForm.setValue("token", res.devResetToken);
      }
      setStep("reset");
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, "Unable to process reset request"));
    }
  };

  const handleReset = async (values: ResetPasswordInput) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await authApi.resetPassword(values);
      setStatusMessage(res.message);
      setTimeout(() => router.push("/login"), 1200);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, "Unable to reset password"));
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
      <Link href="/" className="mb-6 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-md border border-emerald-500/40 bg-emerald-500/10">
          <Box className="h-4 w-4 text-emerald-400" />
        </div>
        <span className="text-sm font-semibold">MeshForge AI</span>
      </Link>

      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-lg">
            {step === "request" ? "Reset Password" : "Set New Password"}
          </CardTitle>
          <CardDescription>
            {step === "request"
              ? "Enter your account email to generate a password reset token."
              : "Enter your reset token and choose a new password."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {errorMessage && (
            <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {errorMessage}
            </div>
          )}
          {statusMessage && (
            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300 break-all">
              {statusMessage}
            </div>
          )}

          {step === "request" ? (
            <form onSubmit={requestForm.handleSubmit(handleRequest)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Account Email</Label>
                <Input id="email" type="email" {...requestForm.register("email")} />
                {requestForm.formState.errors.email && (
                  <p className="text-[11px] text-red-400">
                    {requestForm.formState.errors.email.message}
                  </p>
                )}
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={requestForm.formState.isSubmitting}
              >
                {requestForm.formState.isSubmitting ? "Sending..." : "Send Reset Instructions"}
              </Button>
            </form>
          ) : (
            <form onSubmit={resetForm.handleSubmit(handleReset)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="token">Reset Token</Label>
                <Input id="token" {...resetForm.register("token")} />
                {resetForm.formState.errors.token && (
                  <p className="text-[11px] text-red-400">
                    {resetForm.formState.errors.token.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">New Password</Label>
                <Input id="password" type="password" {...resetForm.register("password")} />
                {resetForm.formState.errors.password && (
                  <p className="text-[11px] text-red-400">
                    {resetForm.formState.errors.password.message}
                  </p>
                )}
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={resetForm.formState.isSubmitting}
              >
                {resetForm.formState.isSubmitting ? "Updating..." : "Update Password"}
              </Button>
            </form>
          )}

          <p className="text-center text-xs text-muted-foreground">
            <Link href="/login" className="text-emerald-400 hover:underline">
              Back to Sign In
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
