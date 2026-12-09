"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Box } from "lucide-react";
import { loginSchema, type LoginInput } from "@platform/shared-validation";
import { ErrorState } from "@/components/common/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi, extractApiErrorMessage } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      const { user } = await authApi.login(values);
      queryClient.setQueryData(["auth", "me"], { user });
      router.push("/workspace");
    } catch (error) {
      setServerError(extractApiErrorMessage(error, "Unable to sign in"));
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
          <h1 className="text-lg font-semibold tracking-tight text-[#F5F5F0]">Sign in</h1>
          <p className="text-xs text-[#92978F]">
            Access your workspace, project history, and generation queue.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && <ErrorState title="Sign in failed" message={serverError} />}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" placeholder="you@studio.dev" {...register("email")} />
            {errors.email && <p className="text-[11px] text-[#EF4444]">{errors.email.message}</p>}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link href="/forgot-password" className="text-[11px] text-[#92978F] hover:text-[#F5F5F0]">
                Forgot password?
              </Link>
            </div>
            <Input id="password" type="password" placeholder="••••••••" {...register("password")} />
            {errors.password && (
              <p className="text-[11px] text-[#EF4444]">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Signing in..." : "Login"}
          </Button>
        </form>

        <div className="border-t border-[#2B302B] pt-4 text-center text-xs text-[#92978F]">
          No account yet?{" "}
          <Link href="/register" className="text-[#F5F5F0] hover:underline">
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}
