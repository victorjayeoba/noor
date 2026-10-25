import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.ts";

// localhost — the reason 5432 is never exposed. docs/infrastructure.md §1
export const db = drizzle(new pg.Pool({ connectionString: process.env.DATABASE_URL }), { schema });
