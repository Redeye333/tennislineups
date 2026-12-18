// Applies database migrations. Runs before every Vercel build.
import { connect } from "./db";

async function main() {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL && process.env.VERCEL) {
    throw new Error("DATABASE_URL is not set. Connect a Neon database to this Vercel project first.");
  }
  const c = await connect();
  console.log(`Migrating ${c.kind} database…`);
  await c.migrate();
  await c.close();
  console.log("Database is up to date.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
