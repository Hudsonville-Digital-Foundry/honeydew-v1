import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@honeydew/ui", "@honeydew/core", "@honeydew/db"],
};

export default nextConfig;
