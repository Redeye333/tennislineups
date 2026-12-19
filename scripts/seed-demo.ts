// Fills a LOCAL database with the Sawgrass 3.5 · Winter 2027 demo from the mockups.
// Sample players and opponents only; the real schedule replaces this.
//   npm run db:seed:demo
// Demo captain: "Tom Daly", PIN from DEMO_PIN (default 1234). Everyone else picks a PIN on first sign-in.
import { randomBytes, scryptSync } from "node:crypto";
import { sql } from "drizzle-orm";
import { connect, schema } from "./db";

function hashPin(pin: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${scryptSync(pin, salt, 32).toString("base64")}`;
}

async function main() {
  const c = await connect();
  if (c.kind !== "pglite" && process.env.ALLOW_DEMO_SEED !== "1") {
    throw new Error("Refusing to put demo data in a real database. Set ALLOW_DEMO_SEED=1 to override.");
  }
  await c.migrate();
  const db = c.db;
  // Start the demo from a clean slate.
  await db.execute(sql`truncate teams, people, audit_log, sessions cascade`);

  const [team] = await db
    .insert(schema.teams)
    .values({ slug: "sawgrass-35", name: "Sawgrass 3.5", homeVenueName: "Sawgrass Country Club", homeAddress: "" })
    .returning();
  const [season] = await db
    .insert(schema.seasons)
    .values({ teamId: team.id, slug: "winter-2027", name: "Winter 2027", isCurrent: true, playersNeeded: 8 })
    .returning();

  const names = ["Mike Alvarez", "Dan Brooks", "Chris Chen", "Tom Daly", "Raj Patel", "Steve Kim", "Ben Ortiz", "Joe Walsh", "Sam Lee"];
  const people = await db
    .insert(schema.people)
    .values(
      names.map((name) => ({
        name,
        isAdmin: name === "Tom Daly",
        pinHash: name === "Tom Daly" ? hashPin(process.env.DEMO_PIN ?? "1234") : null,
        pinSetAt: name === "Tom Daly" ? new Date() : null,
      })),
    )
    .returning();
  await db.insert(schema.seasonMembers).values(
    people.map((p) => ({
      seasonId: season.id,
      personId: p.id,
      role: p.name === "Tom Daly" || p.name === "Chris Chen" ? ("captain" as const) : ("player" as const),
    })),
  );

  const games: [string, string, boolean, string, string, string, string][] = [
    ["2027-01-10", "Riverside TC", true, "18:30", "20:00", "", ""],
    ["2027-01-24", "Oak Hill", false, "19:00", "20:30", "Oak Hill Racquet Club", "12 Ridge Rd"],
    ["2027-02-07", "Lakeview", true, "18:30", "20:00", "", ""],
    ["2027-02-21", "Summit Park", false, "17:00", "18:30", "Summit Park Tennis Center", ""],
    ["2027-03-07", "Westgate", true, "18:30", "20:00", "", ""],
    ["2027-03-21", "North Shore", false, "19:30", "21:00", "North Shore Athletic Club", ""],
  ];
  const matches = await db
    .insert(schema.matches)
    .values(
      games.map(([matchDate, opponent, isHome, startTime, endTime, locationName, address]) => ({
        seasonId: season.id,
        matchDate,
        opponent,
        isHome,
        startTime,
        endTime,
        arriveBy: isHome ? "18:15" : null,
        locationName: isHome ? "Sawgrass Country Club" : locationName,
        address,
        courtsConfirmed: opponent === "Lakeview",
        notes: opponent === "Lakeview" ? "Bring a new can of balls. Lineup posted Thursday night." : "",
      })),
    )
    .returning();
  const lakeview = matches.find((m) => m.opponent === "Lakeview")!;
  await db
    .insert(schema.matchCourts)
    .values(["3", "4", "5", "6"].map((label, i) => ({ matchId: lakeview.id, label, startTime: "18:30", endTime: "20:00", sort: i })));

  // Rows follow `names`, columns follow `games`. I = in, M = maybe, O = out, - = no reply.
  const grid = ["IIIMIO", "IOIIM-", "IIIOII", "IMIOI-", "OIIIM-", "IIMI--", "IMIOI-", "M-----", "IIIIO-"];
  const code = { I: "in", M: "maybe", O: "out" } as const;
  const rows = people.flatMap((p) => {
    const g = grid[names.indexOf(p.name)];
    return matches.flatMap((m, j) => {
      const ch = g[j] as keyof typeof code | "-";
      return ch === "-" ? [] : [{ matchId: m.id, personId: p.id, status: code[ch], updatedById: p.id }];
    });
  });
  await db.insert(schema.availability).values(rows);

  console.log(`Seeded ${team.name} · ${season.name}: ${people.length} players, ${matches.length} matches.`);
  console.log(`Open http://localhost:3000/${team.slug}`);
  await c.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
