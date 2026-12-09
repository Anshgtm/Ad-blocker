import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["three", "@platform/shared-types", "@platform/shared-validation"],
  experimental: {
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
