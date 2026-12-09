import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors duration-150",
  {
    variants: {
      variant: {
        default: "border-[#A3E635]/35 bg-[#A3E635]/10 text-[#A3E635]",
        success: "border-[#22C55E]/35 bg-[#22C55E]/10 text-[#22C55E]",
        secondary: "border-[#2B302B] bg-[#1C1F1C] text-[#92978F]",
        destructive: "border-[#EF4444]/35 bg-[#EF4444]/10 text-[#EF4444]",
        warning: "border-amber-500/35 bg-amber-500/10 text-amber-300",
        outline: "border-[#2B302B] bg-transparent text-[#92978F]",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
