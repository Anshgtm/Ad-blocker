import type { ReactNode } from "react";
import { ProtectedAppShell } from "@/components/layout/ProtectedAppShell";

export default function ProtectedAppLayout({ children }: { children: ReactNode }) {
  return <ProtectedAppShell>{children}</ProtectedAppShell>;
}
