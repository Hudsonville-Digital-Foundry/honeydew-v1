/**
 * Static auth instance used solely by `@better-auth/cli generate` to introspect
 * the configured plugins and emit Drizzle schema for them.
 *
 * The CLI never executes queries — it only walks the plugin config — so the
 * stubbed D1 binding is safe. Do NOT import this from runtime code.
 *
 * Workflow when changing auth config:
 *   bun auth:generate     # regenerate packages/db/src/schema/auth.generated.ts
 *   bun db:generate       # generate Drizzle migration from the new schema
 *   bunx wrangler d1 migrations apply honeydew-db --local   # apply locally
 */
import { createAuth } from "./auth";

export const auth = createAuth({
  DB: {} as D1Database,
});

export default auth;
