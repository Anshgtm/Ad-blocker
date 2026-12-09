import type { ReactNode } from "react";
import { AlertCircle, Box, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-md border border-[#2B302B] bg-[#171917] px-6 py-10 text-center",
        className
      )}
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-md border border-[#2B302B] bg-[#1C1F1C] text-[#92978F]">
        {icon ?? <Box className="h-4 w-4" />}
      </div>
      <p className="mt-3 text-sm font-medium text-[#F5F5F0]">{title}</p>
      <p className="mt-1 max-w-sm text-xs text-[#92978F] leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message,
  action,
  className,
}: {
  title?: string;
  message: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-2 rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-xs",
        className
      )}
    >
      <div className="flex items-center gap-2 font-medium text-[#F5F5F0]">
        <AlertCircle className="h-4 w-4 text-[#EF4444]" />
        <span>{title}</span>
      </div>
      <p className="text-[#F5F5F0]/80">{message}</p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function LoadingState({
  label = "Loading...",
  sublabel,
  className,
}: {
  label?: string;
  sublabel?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-md border border-[#2B302B] bg-[#171917] px-6 py-10 text-center",
        className
      )}
    >
      <Loader2 className="h-5 w-5 animate-spin text-[#A3E635]" />
      <p className="text-xs font-medium text-[#F5F5F0]">{label}</p>
      {sublabel && <p className="font-mono text-[11px] text-[#71776F]">{sublabel}</p>}
    </div>
  );
}
