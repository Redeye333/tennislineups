// Adds a roster from a CSV file to a team's season, creating the team and season if needed.
// Safe to re-run: people are matched by name (ignoring case) within the team, never duplicated.
//
//   npx tsx --env-file=.env.local scripts/import-roster.ts <file.csv> "<Team name>" "<Season name>"
//
// CSV columns (header row required): name,ntrp,role   (role is "captain" or blank)
// Without DATABASE_URL in the environment this writes to the local sample database.
import { readFileSync } from "node:fs";
import { and, eq } from "drizzle-orm";
import { connect, schema } from "./db";

function slugify(s: string) {
  return s.toLowerCase().replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-");
}

async function main() {
  const [file, teamName, seasonName] = process.argv.slice(2);
  if (!file || !teamName || !seasonName) throw new Error('Usage: import-roster.ts <file.csv> "<Team>" "<Season>"');
  const rows = readFileSync(file, "utf8")
    .split(/\r?\n/)
    .slice(1)
    .map((l) => l.split(",").map((c) => c.trim()))
    .filter((c) => c[0]);

  const c = await connect();
  await c.migrate();
  const db = c.db;
  console.log(`Importing into the ${c.kind} database…`);

  const teamSlug = slugify(teamName);
  let team = (await db.select().from(schema.teams).where(eq(schema.teams.slug, teamSlug)).limit(1))[0];
  if (!team) {
    [team] = await db
      .insert(schema.teams)
      .values({ slug: teamSlug, name: teamName, homeVenueName: "Sawgrass Country Club" })
      .returning();
    console.log(`Created team ${team.name} (/${team.slug})`);
  }
  const seasonSlug = slugify(seasonName);
  let season = (
    await db
      .select()
      .from(schema.seasons)
      .where(and(eq(schema.seasons.teamId, team.id), eq(schema.seasons.slug, seasonSlug)))
      .limit(1)
  )[0];
  if (!season) {
    const hasCurrent = (
      await db.select().from(schema.seasons).where(and(eq(schema.seasons.teamId, team.id), eq(schema.seasons.isCurrent, true)))
    ).length;
    [season] = await db
      .insert(schema.seasons)
      .values({ teamId: team.id, slug: seasonSlug, name: seasonName, isCurrent: !hasCurrent })
      .returning();
    console.log(`Created season ${season.name} (/${team.slug}/${season.slug})`);
  }

  // Everyone who has ever been on this team, by lower-case name.
  const known = await db
    .selectDistinct({ id: schema.people.id, name: schema.people.name })
    .from(schema.seasonMembers)
    .innerJoin(schema.seasons, eq(schema.seasons.id, schema.seasonMembers.seasonId))
    .innerJoin(schema.people, eq(schema.people.id, schema.seasonMembers.personId))
    .where(eq(schema.seasons.teamId, team.id));
  const byName = new Map(known.map((p) => [p.name.toLowerCase(), p.id]));

  for (const [name, ntrp, roleRaw] of rows) {
    const role = roleRaw?.toLowerCase() === "captain" ? "captain" : "player";
    let id = byName.get(name.toLowerCase());
    if (id) {
      await db.update(schema.people).set({ name, ntrp: ntrp || null }).where(eq(schema.people.id, id));
    } else {
      const [created] = await db.insert(schema.people).values({ name, ntrp: ntrp || null }).returning();
      id = created.id;
      byName.set(name.toLowerCase(), id);
    }
    await db
      .insert(schema.seasonMembers)
      .values({ seasonId: season.id, personId: id!, role })
      .onConflictDoUpdate({ target: [schema.seasonMembers.seasonId, schema.seasonMembers.personId], set: { role } });
    console.log(`  ${name.padEnd(20)} ${ntrp || "-"}  ${role}`);
  }
  const n = (await db.select().from(schema.seasonMembers).where(eq(schema.seasonMembers.seasonId, season.id))).length;
  console.log(`Done. ${team.name} · ${season.name} roster: ${n} players.`);
  await c.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
