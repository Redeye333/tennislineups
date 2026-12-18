import "server-only";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

export type DB = NodePgDatabase<typeof schema>;

export const DB_NOT_CONNECTED = "The database isn't connected yet.";

declare global {
  var __tennisDb: Promise<DB> | undefined;
}

export function databaseUrl() {
  return process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
}

async function create(): Promise<DB> {
  const url = databaseUrl();
  if (url) {
    // Neon Postgres (or any Postgres) on Vercel.
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const pool = new Pool({ connectionString: url, max: 5 });
    try {
      const { attachDatabasePool } = await import("@vercel/functions");
      attachDatabasePool(pool);
    } catch {
      // Not running on Vercel.
    }
    return drizzle(pool, { schema, casing: "snake_case" });
  }

  if (process.env.VERCEL) {
    // Never fall back to a local file database on Vercel.
    throw new Error(DB_NOT_CONNECTED);
  }

  // No DATABASE_URL: a local Postgres stored in ./.data, for development.
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = process.env.PGLITE_DIR ?? ".data/pglite";
  (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle(client, { schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder: "drizzle" });
  return db as unknown as DB;
}

/** The database, created once per server process. */
export function getDb(): Promise<DB> {
  globalThis.__tennisDb ??= create().catch((err) => {
    globalThis.__tennisDb = undefined;
    throw err;
  });
  return globalThis.__tennisDb;
}

export { schema };
