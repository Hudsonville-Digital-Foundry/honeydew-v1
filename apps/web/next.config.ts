import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@honeydew/ui", "@honeydew/core", "@honeydew/db", "@honeydew/sync-client"],
};

export default nextConfig;
