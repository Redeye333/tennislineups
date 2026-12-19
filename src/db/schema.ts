import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

/** A team in a league, e.g. "Sawgrass 3.5". Lives at /<slug>. */
export const teams = pgTable("teams", {
  id: uuid().primaryKey().defaultRandom(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  homeVenueName: text().notNull().default(""),
  homeAddress: text().notNull().default(""),
  createdAt: createdAt(),
});

/** One season of a team, e.g. "Winter 2027". Lives at /<team>/<slug>. */
export const seasons = pgTable(
  "seasons",
  {
    id: uuid().primaryKey().defaultRandom(),
    teamId: uuid()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    slug: text().notNull(),
    name: text().notNull(),
    playersNeeded: integer().notNull().default(8),
    isCurrent: boolean().notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("seasons_team_slug").on(t.teamId, t.slug)],
);

/** A person. One identity and PIN across every team and season. */
export const people = pgTable("people", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  email: text(),
  phone: text(),
  /** NTRP rating as written, e.g. "3.5". */
  ntrp: text(),
  pinHash: text(),
  pinSetAt: timestamp({ withTimezone: true }),
  failedPinAttempts: integer().notNull().default(0),
  lockedUntil: timestamp({ withTimezone: true }),
  isAdmin: boolean().notNull().default(false),
  createdAt: createdAt(),
});

/** Who is on a season's roster, and whether they captain it. */
export const seasonMembers = pgTable(
  "season_members",
  {
    seasonId: uuid()
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    personId: uuid()
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    role: text({ enum: ["player", "captain"] }).notNull().default("player"),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.seasonId, t.personId] })],
);

export const matches = pgTable(
  "matches",
  {
    id: uuid().primaryKey().defaultRandom(),
    seasonId: uuid()
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    opponent: text().notNull(),
    matchDate: date({ mode: "string" }).notNull(),
    /** 24-hour "HH:MM" local time. */
    startTime: text().notNull(),
    endTime: text(),
    arriveBy: text(),
    isHome: boolean().notNull().default(true),
    locationName: text().notNull().default(""),
    address: text().notNull().default(""),
    courtsConfirmed: boolean().notNull().default(false),
    notes: text().notNull().default(""),
    createdAt: createdAt(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("matches_season_date").on(t.seasonId, t.matchDate)],
);

export const matchCourts = pgTable("match_courts", {
  id: uuid().primaryKey().defaultRandom(),
  matchId: uuid()
    .notNull()
    .references(() => matches.id, { onDelete: "cascade" }),
  label: text().notNull(),
  startTime: text(),
  endTime: text(),
  sort: integer().notNull().default(0),
});

export const availability = pgTable(
  "availability",
  {
    matchId: uuid()
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    personId: uuid()
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    status: text({ enum: ["in", "maybe", "out"] }).notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedById: uuid().references(() => people.id, { onDelete: "set null" }),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.personId] })],
);

/** A remembered device. The cookie holds a random token; we store its hash. */
export const sessions = pgTable("sessions", {
  id: text().primaryKey(),
  personId: uuid()
    .notNull()
    .references(() => people.id, { onDelete: "cascade" }),
  userAgent: text(),
  createdAt: createdAt(),
  lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp({ withTimezone: true }).notNull(),
});

/** Who changed what, for captains to look back on. */
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid().primaryKey().defaultRandom(),
    seasonId: uuid().references(() => seasons.id, { onDelete: "cascade" }),
    actorId: uuid().references(() => people.id, { onDelete: "set null" }),
    action: text().notNull(),
    details: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index("audit_season_created").on(t.seasonId, t.createdAt)],
);

export type Team = typeof teams.$inferSelect;
export type Season = typeof seasons.$inferSelect;
export type Person = typeof people.$inferSelect;
export type Match = typeof matches.$inferSelect;
export type MatchCourt = typeof matchCourts.$inferSelect;
export type Status = "in" | "maybe" | "out";
export type Role = "player" | "captain";
