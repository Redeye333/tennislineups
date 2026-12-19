import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Match, MatchCourt, Role, Season, Status, Team } from "@/db/schema";
import { getCurrentPerson, type CurrentPerson } from "./auth";

export type RosterEntry = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  ntrp: string | null;
  role: Role;
  hasPin: boolean;
  isAdmin: boolean;
  lockedUntil: Date | null;
};

export type MatchWithCourts = Match & { courts: MatchCourt[] };

export const adminExists = cache(async () => {
  const db = await getDb();
  const rows = await db.select({ id: schema.people.id }).from(schema.people).where(eq(schema.people.isAdmin, true)).limit(1);
  return rows.length > 0;
});

export const getTeamsWithSeasons = cache(async () => {
  const db = await getDb();
  const teams = await db.select().from(schema.teams).orderBy(asc(schema.teams.name));
  const seasons = await db.select().from(schema.seasons).orderBy(desc(schema.seasons.createdAt));
  return teams.map((t) => ({
    team: t,
    seasons: seasons.filter((s) => s.teamId === t.id),
    current: seasons.find((s) => s.teamId === t.id && s.isCurrent) ?? seasons.find((s) => s.teamId === t.id) ?? null,
  }));
});

export const getTeam = cache(async (slug: string) => {
  const db = await getDb();
  const rows = await db.select().from(schema.teams).where(eq(schema.teams.slug, slug)).limit(1);
  return rows[0] ?? null;
});

export const getSeasons = cache(async (teamId: string) => {
  const db = await getDb();
  return db.select().from(schema.seasons).where(eq(schema.seasons.teamId, teamId)).orderBy(desc(schema.seasons.createdAt));
});

export type SeasonContext = {
  team: Team;
  season: Season;
  seasons: Season[];
  person: CurrentPerson | null;
  /** The signed-in person's role on this season, if they are on the roster. */
  role: Role | null;
  isCaptain: boolean;
  base: string;
};

/** Resolve /<team>/<season> plus who is looking at it. 404s if either is unknown. */
export const getSeasonContext = cache(async (teamSlug: string, seasonSlug: string): Promise<SeasonContext> => {
  const team = await getTeam(teamSlug);
  if (!team) notFound();
  const seasons = await getSeasons(team.id);
  const season = seasons.find((s) => s.slug === seasonSlug);
  if (!season) notFound();
  const person = await getCurrentPerson();
  let role: Role | null = null;
  if (person) {
    const db = await getDb();
    const m = await db
      .select({ role: schema.seasonMembers.role })
      .from(schema.seasonMembers)
      .where(and(eq(schema.seasonMembers.seasonId, season.id), eq(schema.seasonMembers.personId, person.id)))
      .limit(1);
    role = m[0]?.role ?? null;
  }
  const isCaptain = role === "captain" || !!person?.isAdmin;
  return { team, season, seasons, person, role, isCaptain, base: `/${team.slug}/${season.slug}` };
});

export const getRoster = cache(async (seasonId: string): Promise<RosterEntry[]> => {
  const db = await getDb();
  const rows = await db
    .select({
      id: schema.people.id,
      name: schema.people.name,
      email: schema.people.email,
      phone: schema.people.phone,
      ntrp: schema.people.ntrp,
      role: schema.seasonMembers.role,
      pinHash: schema.people.pinHash,
      isAdmin: schema.people.isAdmin,
      lockedUntil: schema.people.lockedUntil,
    })
    .from(schema.seasonMembers)
    .innerJoin(schema.people, eq(schema.people.id, schema.seasonMembers.personId))
    .where(eq(schema.seasonMembers.seasonId, seasonId))
    .orderBy(asc(schema.people.name));
  return rows.map(({ pinHash, ...r }) => ({ ...r, hasPin: !!pinHash }));
});

export const getMatches = cache(async (seasonId: string): Promise<MatchWithCourts[]> => {
  const db = await getDb();
  const ms = await db
    .select()
    .from(schema.matches)
    .where(eq(schema.matches.seasonId, seasonId))
    .orderBy(asc(schema.matches.matchDate), asc(schema.matches.startTime));
  if (ms.length === 0) return [];
  const courts = await db
    .select()
    .from(schema.matchCourts)
    .where(inArray(schema.matchCourts.matchId, ms.map((m) => m.id)))
    .orderBy(asc(schema.matchCourts.sort));
  return ms.map((m) => ({ ...m, courts: courts.filter((c) => c.matchId === m.id) }));
});

/** availability[matchId][personId] = status */
export const getAvailability = cache(async (seasonId: string) => {
  const db = await getDb();
  const rows = await db
    .select({ matchId: schema.availability.matchId, personId: schema.availability.personId, status: schema.availability.status })
    .from(schema.availability)
    .innerJoin(schema.matches, eq(schema.matches.id, schema.availability.matchId))
    .where(eq(schema.matches.seasonId, seasonId));
  const map: Record<string, Record<string, Status>> = {};
  for (const r of rows) (map[r.matchId] ??= {})[r.personId] = r.status;
  return map;
});

export const getRecentActivity = cache(async (seasonId: string, limit = 30) => {
  const db = await getDb();
  return db
    .select({
      id: schema.auditLog.id,
      action: schema.auditLog.action,
      details: schema.auditLog.details,
      createdAt: schema.auditLog.createdAt,
      actor: schema.people.name,
    })
    .from(schema.auditLog)
    .leftJoin(schema.people, eq(schema.people.id, schema.auditLog.actorId))
    .where(eq(schema.auditLog.seasonId, seasonId))
    .orderBy(desc(schema.auditLog.createdAt))
    .limit(limit);
});

/** People on any roster of this team who are not on this season yet. */
export const getTeamPeopleNotInSeason = cache(async (teamId: string, seasonId: string) => {
  const db = await getDb();
  const all = await db
    .selectDistinct({ id: schema.people.id, name: schema.people.name })
    .from(schema.seasonMembers)
    .innerJoin(schema.seasons, eq(schema.seasons.id, schema.seasonMembers.seasonId))
    .innerJoin(schema.people, eq(schema.people.id, schema.seasonMembers.personId))
    .where(eq(schema.seasons.teamId, teamId));
  const inSeason = new Set((await getRoster(seasonId)).map((r) => r.id));
  return all.filter((p) => !inSeason.has(p.id)).sort((a, b) => a.name.localeCompare(b.name));
});

export function countIn(avail: Record<string, Status> | undefined) {
  return Object.values(avail ?? {}).filter((s) => s === "in").length;
}
