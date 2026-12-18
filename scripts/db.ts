// Database connection for command-line scripts (not the app).
import * as schema from "../src/db/schema";

export async function connect() {
  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (url) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const pool = new Pool({ connectionString: url, max: 1 });
    const db = drizzle(pool, { schema, casing: "snake_case" });
    return {
      db,
      migrate: () => migrate(db, { migrationsFolder: "drizzle" }),
      close: () => pool.end(),
      kind: "postgres" as const,
    };
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const dir = process.env.PGLITE_DIR ?? ".data/pglite";
  (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle(client, { schema, casing: "snake_case" });
  return {
    db,
    migrate: () => migrate(db, { migrationsFolder: "drizzle" }),
    close: () => client.close(),
    kind: "pglite" as const,
  };
}

export { schema };
