import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/** Driver-agnostic handle (postgres-js in prod, PGlite in tests). */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

export function createDb(url: string) {
  // Supabase's transaction pooler (port 6543) doesn't support prepared statements.
  const client = postgres(url, { prepare: false, max: 10, idle_timeout: 20 });
  const db = drizzle({ client, schema }) as unknown as Database;

  return { db, close: () => client.end({ timeout: 5 }) };
}

export { schema };
