import * as React from "react";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    className={cn(
      "flex min-h-[88px] w-full rounded-md border border-[#2B302B] bg-[#101110] px-3 py-2 text-sm text-[#F5F5F0] transition-colors duration-150 placeholder:text-[#71776F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]/60 disabled:cursor-not-allowed disabled:opacity-50",
      className
    )}
    ref={ref}
    {...props}
  />
));
Textarea.displayName = "Textarea";
