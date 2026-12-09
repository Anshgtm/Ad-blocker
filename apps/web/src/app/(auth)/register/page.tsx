"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Box } from "lucide-react";
import { registerSchema, type RegisterInput } from "@platform/shared-validation";
import { ErrorState } from "@/components/common/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi, extractApiErrorMessage } from "@/lib/api-client";

export default function RegisterPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
  });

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
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#101110] p-4">
      <Link href="/" className="mb-6 flex items-center gap-2.5 text-[#F5F5F0]">
        <div className="flex h-7 w-7 items-center justify-center rounded border border-[#2B302B] bg-[#171917]">
          <Box className="h-3.5 w-3.5 text-[#A3E635]" />
        </div>
        <span className="text-sm font-semibold tracking-tight">MeshForge</span>
      </Link>

      <div className="w-full max-w-sm rounded-md border border-[#2B302B] bg-[#171917] p-6 space-y-5">
        <div className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight text-[#F5F5F0]">Create account</h1>
          <p className="text-xs text-[#92978F]">
            Start generating Text-to-3D and Image-to-3D assets.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && <ErrorState title="Registration failed" message={serverError} />}

          <div className="space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" placeholder="Alex Rivera" {...register("name")} />
            {errors.name && <p className="text-[11px] text-[#EF4444]">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" placeholder="alex@studio.dev" {...register("email")} />
            {errors.email && <p className="text-[11px] text-[#EF4444]">{errors.email.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="Min 8 chars, uppercase + number"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-[11px] text-[#EF4444]">{errors.password.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Creating account..." : "Create Account"}
          </Button>
        </form>

        <div className="border-t border-[#2B302B] pt-4 text-center text-xs text-[#92978F]">
          Already have an account?{" "}
          <Link href="/login" className="text-[#F5F5F0] hover:underline">
            Login
          </Link>
        </div>
      </div>
    </div>
  );
}
