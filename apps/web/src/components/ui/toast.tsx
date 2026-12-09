"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useToastStore } from "@/stores/toast-store";

export function ToastViewport() {
  const { toasts, dismissToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="flex items-start gap-2.5 rounded-md border border-[#2B302B] bg-[#1C1F1C] p-3 text-xs text-[#F5F5F0] shadow-md"
        >
          {toast.variant === "error" ? (
            <AlertCircle className="h-4 w-4 text-[#EF4444] shrink-0 mt-0.5" />
          ) : toast.variant === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-[#22C55E] shrink-0 mt-0.5" />
          ) : (
            <Info className="h-4 w-4 text-[#A3E635] shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="font-medium">{toast.title}</p>
            {toast.description && <p className="text-[#92978F]">{toast.description}</p>}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-[#71776F] hover:text-[#F5F5F0] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
