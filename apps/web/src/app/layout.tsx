import type { Metadata } from "next";
import { Inter } from "next/font/google";
import type { ReactNode } from "react";
import { AppProviders } from "@/components/providers/AppProviders";
import { ToastViewport } from "@/components/ui/toast";
import "./globals.css";
import "./tokens.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MeshForge — From Imagination to Geometry",
  description:
    "Transform your ideas and photographs into realistic, textured 3D models using open-source AI.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${inter.className}`}>
      <body className="min-h-screen bg-[#101110] text-[#F5F5F0] font-sans selection:bg-[#A3E635]/20 selection:text-[#F5F5F0]">
        <AppProviders>
          {children}
          <ToastViewport />
        </AppProviders>
      </body>
    </html>
  );
}
