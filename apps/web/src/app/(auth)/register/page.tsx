"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { registerSchema, type RegisterInput } from "@platform/shared-validation";
import { PasswordField } from "@/components/arc/PasswordField";
import { AuthCardShell } from "@/components/auth/AuthCardShell";
import { ErrorState } from "@/components/common/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi, extractApiErrorMessage } from "@/lib/api-client";

export default function RegisterPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const [productUpdates, setProductUpdates] = useState(false);

  const {
    register,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
  });

  const passwordValue = watch("password") ?? "";

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    try {
      const { user } = await authApi.register(values);
      queryClient.setQueryData(["auth", "me"], { user });
      router.push("/workspace");
    } catch (error) {
      setServerError(extractApiErrorMessage(error, "Unable to create account"));
    }
  };

  return (
    <AuthCardShell
      title="Create your account"
      subtitle="Start with your work email. You can invite your team after."
      footer={
        <>
          Have an account?{" "}
          <Link href="/login" className="font-medium text-[#F5F5F0] hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {serverError && <ErrorState title="Registration failed" message={serverError} />}

        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-xs font-medium text-[#F5F5F0]">
            Full name
          </Label>
          <Input
            id="name"
            placeholder="Jasmine Brooks"
            className="h-9.5 border-[#2B302B] bg-[#101110] text-sm"
            {...register("name")}
          />
          {errors.name && <p className="text-[11px] text-[#EF4444]">{errors.name.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs font-medium text-[#F5F5F0]">
            Work email
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="name@example.com"
            className="h-9.5 border-[#2B302B] bg-[#101110] text-sm"
            {...register("email")}
          />
          {errors.email && <p className="text-[11px] text-[#EF4444]">{errors.email.message}</p>}
        </div>

        <PasswordField
          id="password"
          label="Password"
          placeholder="••••••••"
          description="Use 8 or more characters."
          showStrength
          strengthValue={passwordValue}
          error={errors.password?.message}
          {...register("password")}
        />

        <label className="flex items-center gap-2.5 text-xs text-[#92978F] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={productUpdates}
            onChange={(e) => setProductUpdates(e.target.checked)}
            className="h-3.5 w-3.5 rounded border border-[#2B302B] bg-[#101110] accent-[#A3E635]"
          />
          <span>Email me product updates</span>
        </label>

        <Button
          type="submit"
          className="h-10 w-full rounded-lg bg-[#F5F5F0] text-sm font-medium text-[#101110] hover:bg-white"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Creating account..." : "Create account"}
        </Button>

        <p className="text-center text-[11px] text-[#71776F]">
          By creating an account you agree to the{" "}
          <Link href="/docs" className="text-[#92978F] underline underline-offset-2 hover:text-[#F5F5F0]">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/docs" className="text-[#92978F] underline underline-offset-2 hover:text-[#F5F5F0]">
            Privacy policy
          </Link>
          .
        </p>
      </form>
    </AuthCardShell>
  );
}
