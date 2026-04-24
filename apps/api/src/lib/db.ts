import * as schema from "@honeydew/db";
import { drizzle } from "drizzle-orm/d1";

export function getDb(d1: D1Database) {
  return drizzle(d1, { schema });
}

export type Db = ReturnType<typeof getDb>;

/**
 * Serialize a Drizzle row for JSON responses.
 * Converts `Date` values to ISO-8601 strings; all other values pass through.
 */
export function ser<T extends Record<string, unknown>>(row: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = v instanceof Date ? v.toISOString() : v;
  }
  return out;
}

export function serMany<T extends Record<string, unknown>>(rows: T[]): Record<string, unknown>[] {
  return rows.map(ser);
}
