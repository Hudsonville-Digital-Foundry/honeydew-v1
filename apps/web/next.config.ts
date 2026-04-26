import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@honeydew/ui", "@honeydew/core", "@honeydew/db"],
};

// Loads the wrangler bindings (D1, R2, service binding to honeydew-api) into
// `getCloudflareContext()` while running `next dev`. Without this, every
// authenticated route 500s with ERR_INVALID_URL because env.API isn't bound.
//
// The api worker still needs to be running locally (`cd apps/api && bunx
// wrangler dev`) for the service binding to actually resolve.
initOpenNextCloudflareForDev();

export default nextConfig;
