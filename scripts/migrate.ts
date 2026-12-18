// Applies database migrations. Runs before every Vercel build.
import { connect } from "./db";

async function main() {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL && process.env.VERCEL) {
    // Let the build finish; the site shows a "database not connected" page until Neon is added.
    console.warn("No DATABASE_URL yet: skipping migrations. Connect Neon in Vercel, then redeploy.");
    return;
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
