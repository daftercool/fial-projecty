import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { pool } from "@/db";

const LOCK_ID = 7_118_404;

/**
 * Creates the tables on a new database and applies later migrations, so the app
 * needs no setup step. The lock keeps parallel starts from doing it twice.
 */
export async function ensureSchema(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("select pg_advisory_lock($1)", [LOCK_ID]);
    const { rows } = await client.query<{ tables: boolean; tracked: boolean }>(
      `select to_regclass('public.documents') is not null as tables,
              to_regclass('drizzle.__drizzle_migrations') is not null as tracked`,
    );
    // A database made with `drizzle-kit push` has tables but no history. It is kept up to date by hand.
    if (rows[0].tables && !rows[0].tracked) return;
    await migrate(drizzle(client), { migrationsFolder: path.join(process.cwd(), "drizzle") });
  } finally {
    await client.query("select pg_advisory_unlock($1)", [LOCK_ID]).catch(() => undefined);
    client.release();
  }
}
