/** Applies SQL migrations in ./drizzle to DATABASE_URL.  Run: `bun run db:migrate` */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set (backend/.env)");
  process.exit(1);
}

const client = postgres(url, { prepare: false, max: 1 });

try {
  await migrate(drizzle({ client }), { migrationsFolder: new URL("../../drizzle", import.meta.url).pathname });
  console.log("✔ migrations applied");
} catch (err) {
  console.error("✖ migration failed:", err);
  process.exitCode = 1;
} finally {
  await client.end();
}
