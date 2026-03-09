import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL environment variable is not set. Please configure DATABASE_URL to connect to the database."
  );
}

const pool = new Pool({ connectionString });
export const db = drizzle({ client: pool, schema });
