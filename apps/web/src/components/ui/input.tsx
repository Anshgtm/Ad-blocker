import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        "flex h-9 w-full rounded-md border border-[#2B302B] bg-[#101110] px-3 py-1.5 text-sm text-[#F5F5F0] transition-colors duration-150 placeholder:text-[#71776F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]/60 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = "Input";
