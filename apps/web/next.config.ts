import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ["192.168.137.1", "localhost"],
  transpilePackages: ["@platform/shared-types", "@platform/shared-validation"],
  experimental: {
    turbopackPluginRuntimeStrategy: "workerThreads",
    optimizePackageImports: ["framer-motion", "@react-three/drei"],
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
