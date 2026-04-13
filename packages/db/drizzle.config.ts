import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  driver: "d1-http",
  schema: "./src/schema/index.ts",
  out: "./migrations",
  dbCredentials: {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID ?? "",
    databaseId: "1b3bc62e-c4d7-4574-86f3-e57a5b311ca4",
    token: process.env.CLOUDFLARE_D1_TOKEN ?? "",
  },
});
