import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "drizzle-kit";

/**
 * Drizzle Studio config for the LOCAL wrangler D1.
 *
 * `bun db:studio` (which uses the default `drizzle.config.ts`) hits the
 * production D1 over HTTP. This config instead points drizzle-kit at the
 * sqlite file wrangler creates under apps/api/.wrangler when you run
 * `cd apps/api && bun dev`.
 *
 * The filename is a hash derived from the binding + database name, so we
 * resolve it dynamically (there's only ever one .sqlite file in the
 * miniflare D1 dir besides the metadata one).
 */
function findLocalD1(): string {
  const d1Dir = join(
    process.cwd(),
    "..",
    "..",
    "apps",
    "api",
    ".wrangler",
    "state",
    "v3",
    "d1",
    "miniflare-D1DatabaseObject",
  );

  if (!existsSync(d1Dir)) {
    throw new Error(
      `Local D1 not found at ${d1Dir}. Run \`cd apps/api && bun dev\` once to provision it.`,
    );
  }

  const sqliteFiles = readdirSync(d1Dir)
    .filter((f) => f.endsWith(".sqlite") && f !== "metadata.sqlite")
    .map((f) => join(d1Dir, f));

  if (sqliteFiles.length === 0) {
    throw new Error(
      `No local D1 sqlite file in ${d1Dir}. Run \`cd apps/api && bun dev\` once to provision it.`,
    );
  }

  return sqliteFiles[0];
}

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/schema/index.ts",
  out: "./migrations",
  dbCredentials: {
    url: findLocalD1(),
  },
});
