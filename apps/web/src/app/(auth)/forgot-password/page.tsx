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
import { ErrorState } from "@/components/common/States";
import { Button } from "@/components/ui/button";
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
        res.devResetToken ? `${res.message} (Dev token: ${res.devResetToken})` : res.message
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
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#101110] p-4">
      <Link href="/" className="mb-6 flex items-center gap-2.5 text-[#F5F5F0]">
        <div className="flex h-7 w-7 items-center justify-center rounded border border-[#2B302B] bg-[#171917]">
          <Box className="h-3.5 w-3.5 text-[#A3E635]" />
        </div>
        <span className="text-sm font-semibold tracking-tight">MeshForge</span>
      </Link>

      <div className="w-full max-w-sm rounded-md border border-[#2B302B] bg-[#171917] p-6 space-y-5">
        <div className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight text-[#F5F5F0]">
            {step === "request" ? "Reset password" : "Set new password"}
          </h1>
          <p className="text-xs text-[#92978F]">
            {step === "request"
              ? "Enter your account email to receive a reset token."
              : "Paste your reset token and enter a new password."}
          </p>
        </div>

        {errorMessage && <ErrorState message={errorMessage} />}
        {statusMessage && (
          <div className="rounded border border-[#22C55E]/40 bg-[#22C55E]/10 p-3 text-xs text-[#F5F5F0] break-all">
            {statusMessage}
          </div>
        )}

        {step === "request" ? (
          <form onSubmit={requestForm.handleSubmit(handleRequest)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" {...requestForm.register("email")} />
              {requestForm.formState.errors.email && (
                <p className="text-[11px] text-[#EF4444]">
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
                <p className="text-[11px] text-[#EF4444]">
                  {resetForm.formState.errors.token.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">New Password</Label>
              <Input id="password" type="password" {...resetForm.register("password")} />
              {resetForm.formState.errors.password && (
                <p className="text-[11px] text-[#EF4444]">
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

        <div className="border-t border-[#2B302B] pt-4 text-center text-xs text-[#92978F]">
          <Link href="/login" className="text-[#F5F5F0] hover:underline">
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
