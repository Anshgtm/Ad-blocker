import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppProviders } from "@/components/providers/AppProviders";
import "./globals.css";

export const metadata: Metadata = {
  title: "MeshForge AI — Turn Your Imagination Into 3D",
  description:
    "Self-hostable open-source AI Text-to-3D and Image-to-3D generation studio with interactive PBR GLB/GLTF inspection.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-background text-foreground font-sans selection:bg-emerald-500/20 selection:text-emerald-200">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
