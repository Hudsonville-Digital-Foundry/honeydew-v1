import * as schema from "@honeydew/db";
import { drizzle } from "drizzle-orm/d1";

export function getDb(d1: D1Database) {
  return drizzle(d1, { schema });
}
