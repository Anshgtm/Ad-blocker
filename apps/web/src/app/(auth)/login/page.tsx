"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { loginSchema, type LoginInput } from "@platform/shared-validation";
import { ImmersiveAuthShell } from "@/components/auth/ImmersiveAuthShell";
import { ErrorState } from "@/components/common/States";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi, extractApiErrorMessage } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [oauthNotice, setOauthNotice] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    setOauthNotice(null);
    try {
      const { user } = await authApi.login(values);
      queryClient.setQueryData(["auth", "me"], { user });
      router.push("/workspace");
    } catch (error) {
      setServerError(extractApiErrorMessage(error, "Unable to sign in"));
    }
  };

  return (
    <ImmersiveAuthShell
      topRightPrompt="No account?"
      topRightLinkLabel="Sign up"
      topRightHref="/register"
    >
      <div className="space-y-5">
        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight text-[#F5F5F0]">
            Sign in to MeshForge
          </h1>
          <p className="text-xs leading-relaxed text-[#92978F]">
            Enter your email and password to access your 3D studio and GPU queue.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && <ErrorState title="Sign in failed" message={serverError} />}
          {oauthNotice && (
            <div className="rounded-lg border border-[#2B302B] bg-[#101110]/80 px-3 py-2 text-xs text-[#92978F]">
              {oauthNotice}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-medium text-[#F5F5F0]">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="name@example.com"
              className="h-10 rounded-lg border-white/10 bg-[#101110]/85 text-sm text-[#F5F5F0] placeholder:text-[#71776F]"
              {...register("email")}
            />
            {errors.email && <p className="text-[11px] text-[#EF4444]">{errors.email.message}</p>}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-xs font-medium text-[#F5F5F0]">
                Password
              </Label>
              <Link
                href="/forgot-password"
                className="text-[11px] text-[#92978F] hover:text-[#F5F5F0] transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                className="h-10 rounded-lg border-white/10 bg-[#101110]/85 pr-10 text-sm text-[#F5F5F0] placeholder:text-[#71776F]"
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71776F] hover:text-[#F5F5F0] cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-[11px] text-[#EF4444]">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="h-10 w-full rounded-lg bg-[#F5F5F0] text-sm font-medium text-[#101110] transition-colors hover:bg-white disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-1 border-t border-white/10" />
          <span className="px-3 text-[11px] text-[#71776F]">or</span>
          <div className="flex-1 border-t border-white/10" />
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(["Google", "Apple", "GitHub"] as const).map((provider) => (
            <button
              key={provider}
              type="button"
              onClick={() =>
                setOauthNotice(
                  `${provider} OAuth is not configured in local self-hosted mode. Sign in with email and password.`
                )
              }
              className="flex h-9 items-center justify-center rounded-lg border border-white/10 bg-[#101110]/70 text-xs font-medium text-[#F5F5F0] transition-colors hover:bg-[#222622] cursor-pointer"
            >
              {provider}
            </button>
          ))}
        </div>
      </div>
    </ImmersiveAuthShell>
  );
}
