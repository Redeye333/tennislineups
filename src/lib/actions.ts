"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/db";
import type { Status } from "@/db/schema";
import {
  endSession,
  getCurrentPerson,
  hashPin,
  isValidPin,
  LOCK_MINUTES,
  MAX_PIN_ATTEMPTS,
  refreshSessionCookie,
  startSession,
  verifyPin,
} from "./auth";
import { slugify } from "./format";

export type FormState = { error?: string; ok?: string } | undefined;

async function db() {
  return getDb();
}

async function seasonById(seasonId: string) {
  const d = await db();
  const rows = await d
    .select({ season: schema.seasons, team: schema.teams })
    .from(schema.seasons)
    .innerJoin(schema.teams, eq(schema.teams.id, schema.seasons.teamId))
    .where(eq(schema.seasons.id, seasonId))
    .limit(1);
  if (!rows[0]) throw new Error("Season not found");
  return { ...rows[0], base: `/${rows[0].team.slug}/${rows[0].season.slug}` };
}

async function roleIn(seasonId: string, personId: string) {
  const d = await db();
  const rows = await d
    .select({ role: schema.seasonMembers.role })
    .from(schema.seasonMembers)
    .where(and(eq(schema.seasonMembers.seasonId, seasonId), eq(schema.seasonMembers.personId, personId)))
    .limit(1);
  return rows[0]?.role ?? null;
}

/** The signed-in captain of this season (or a site admin). Throws otherwise. */
async function requireCaptain(seasonId: string) {
  const me = await getCurrentPerson();
  if (!me) throw new Error("Please sign in first.");
  const role = await roleIn(seasonId, me.id);
  if (role !== "captain" && !me.isAdmin) throw new Error("Only captains can do that.");
  return me;
}

async function audit(seasonId: string | null, actorId: string | null, action: string, details: Record<string, unknown> = {}) {
  const d = await db();
  await d.insert(schema.auditLog).values({ seasonId, actorId, action, details });
}

function refreshAll() {
  revalidatePath("/", "layout");
}

const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

// ---------------------------------------------------------------- sign in

export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  const personId = str(form.get("personId"));
  const seasonId = str(form.get("seasonId"));
  const pin = str(form.get("pin"));
  const confirm = str(form.get("confirm"));
  if (!personId || !seasonId) return { error: "Pick your name first." };
  if (!isValidPin(pin)) return { error: "Your PIN is 4 digits." };

  const d = await db();
  const admins = await d.select({ id: schema.people.id }).from(schema.people).where(eq(schema.people.isAdmin, true)).limit(1);
  if (!admins.length) return { error: "This site isn't set up yet." };
  const person = (await d.select().from(schema.people).where(eq(schema.people.id, personId)).limit(1))[0];
  if (!person || !(await roleIn(seasonId, personId))) return { error: "That name isn't on this team's roster." };

  if (person.lockedUntil && person.lockedUntil > new Date()) {
    const mins = Math.ceil((person.lockedUntil.getTime() - Date.now()) / 60000);
    return { error: `Too many wrong PINs. Try again in ${mins} minute${mins === 1 ? "" : "s"}, or ask a captain to reset it.` };
  }

  if (!person.pinHash) {
    if (pin !== confirm) return { error: "Those PINs didn't match. Try again." };
    await d
      .update(schema.people)
      .set({ pinHash: await hashPin(pin), pinSetAt: new Date(), failedPinAttempts: 0, lockedUntil: null })
      .where(eq(schema.people.id, personId));
    await audit(seasonId, personId, "pin.created");
  } else if (!(await verifyPin(pin, person.pinHash))) {
    const failed = person.failedPinAttempts + 1;
    const lock = failed >= MAX_PIN_ATTEMPTS;
    await d
      .update(schema.people)
      .set({
        failedPinAttempts: lock ? 0 : failed,
        lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60000) : null,
      })
      .where(eq(schema.people.id, personId));
    if (lock) return { error: `Too many wrong PINs. Locked for ${LOCK_MINUTES} minutes, or ask a captain to reset it.` };
    const left = MAX_PIN_ATTEMPTS - failed;
    return { error: `Wrong PIN. ${left} ${left === 1 ? "try" : "tries"} left.` };
  } else if (person.failedPinAttempts > 0) {
    await d.update(schema.people).set({ failedPinAttempts: 0 }).where(eq(schema.people.id, personId));
  }

  await startSession(personId);
  const { base } = await seasonById(seasonId);
  refreshAll();
  redirect(base);
}

export async function signOut(form: FormData) {
  await endSession();
  const to = str(form.get("redirectTo"));
  refreshAll();
  redirect(to.startsWith("/") ? to : "/");
}

// ---------------------------------------------------------------- first-run setup

const setupSchema = z.object({
  name: z.string().min(2, "Enter your name."),
  pin: z.string().regex(/^\d{4}$/, "Your PIN is 4 digits."),
  confirm: z.string(),
  teamName: z.string().min(2, "Enter the team name."),
  seasonName: z.string().min(2, "Enter the season name."),
  homeVenueName: z.string(),
  homeAddress: z.string(),
  setupCode: z.string(),
});

export async function setupSite(_prev: FormState, form: FormData): Promise<FormState> {
  const d = await db();
  const admins = await d.select({ id: schema.people.id }).from(schema.people).where(eq(schema.people.isAdmin, true)).limit(1);
  if (admins.length) return { error: "This site is already set up. Sign in from your team's page." };

  const parsed = setupSchema.safeParse(Object.fromEntries([...form.entries()].map(([k, v]) => [k, str(v)])));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;
  const code = process.env.SETUP_CODE;
  if (code && v.setupCode !== code) return { error: "That setup code isn't right." };
  if (v.pin !== v.confirm) return { error: "Those PINs didn't match." };

  const teamSlug = slugify(v.teamName);
  const seasonSlug = slugify(v.seasonName);
  let team = (await d.select().from(schema.teams).where(eq(schema.teams.slug, teamSlug)).limit(1))[0];
  if (!team) {
    [team] = await d
      .insert(schema.teams)
      .values({ slug: teamSlug, name: v.teamName, homeVenueName: v.homeVenueName, homeAddress: v.homeAddress })
      .returning();
  } else {
    await d
      .update(schema.teams)
      .set({ homeVenueName: v.homeVenueName || team.homeVenueName, homeAddress: v.homeAddress || team.homeAddress })
      .where(eq(schema.teams.id, team.id));
  }
  let season = (
    await d
      .select()
      .from(schema.seasons)
      .where(and(eq(schema.seasons.teamId, team.id), eq(schema.seasons.slug, seasonSlug)))
      .limit(1)
  )[0];
  if (!season) {
    [season] = await d
      .insert(schema.seasons)
      .values({ teamId: team.id, slug: seasonSlug, name: v.seasonName, isCurrent: true })
      .returning();
  }
  // If the roster already has this name (e.g. imported before setup), claim that person.
  const existing = (
    await d
      .select({ id: schema.people.id })
      .from(schema.seasonMembers)
      .innerJoin(schema.people, eq(schema.people.id, schema.seasonMembers.personId))
      .where(and(eq(schema.seasonMembers.seasonId, season.id), sql`lower(${schema.people.name}) = lower(${v.name})`))
      .limit(1)
  )[0];
  const pinFields = { isAdmin: true, pinHash: await hashPin(v.pin), pinSetAt: new Date(), failedPinAttempts: 0, lockedUntil: null };
  const [me] = existing
    ? await d.update(schema.people).set(pinFields).where(eq(schema.people.id, existing.id)).returning()
    : await d.insert(schema.people).values({ name: v.name, ...pinFields }).returning();
  await d
    .update(schema.seasonMembers)
    .set({ role: "captain" })
    .where(and(eq(schema.seasonMembers.seasonId, season.id), eq(schema.seasonMembers.personId, me.id)));
  await d.insert(schema.seasonMembers).values({ seasonId: season.id, personId: me.id, role: "captain" }).onConflictDoNothing();
  await audit(season.id, me.id, "site.setup", { team: team.name, season: season.name });
  await startSession(me.id);
  refreshAll();
  redirect(`/${team.slug}/${season.slug}/manage`);
}

// ---------------------------------------------------------------- availability

const statusSchema = z.enum(["in", "maybe", "out"]).nullable();

/**
 * Set someone's answer for a match. Players may set only their own;
 * captains may set anyone's on their season. `status: null` clears it.
 */
export async function setAvailability(matchId: string, status: Status | null, personId?: string): Promise<{ error?: string }> {
  const me = await getCurrentPerson();
  if (!me) return { error: "Please sign in again." };
  const parsed = statusSchema.safeParse(status);
  if (!parsed.success) return { error: "Unknown answer." };
  const d = await db();
  const match = (await d.select().from(schema.matches).where(eq(schema.matches.id, matchId)).limit(1))[0];
  if (!match) return { error: "That match no longer exists." };

  const target = personId ?? me.id;
  const myRole = await roleIn(match.seasonId, me.id);
  const isCaptain = myRole === "captain" || me.isAdmin;
  if (target !== me.id && !isCaptain) return { error: "You can only change your own availability." };
  if (target === me.id && !myRole) return { error: "You're not on this season's roster." };
  if (target !== me.id && !(await roleIn(match.seasonId, target))) return { error: "That player isn't on this roster." };

  if (parsed.data === null) {
    await d
      .delete(schema.availability)
      .where(and(eq(schema.availability.matchId, matchId), eq(schema.availability.personId, target)));
  } else {
    await d
      .insert(schema.availability)
      .values({ matchId, personId: target, status: parsed.data, updatedById: me.id })
      .onConflictDoUpdate({
        target: [schema.availability.matchId, schema.availability.personId],
        set: { status: parsed.data, updatedAt: new Date(), updatedById: me.id },
      });
  }
  if (target !== me.id) {
    await audit(match.seasonId, me.id, "availability.set_for_player", {
      personId: target,
      matchId,
      opponent: match.opponent,
      date: match.matchDate,
      status: parsed.data,
    });
  }
  await refreshSessionCookie();
  refreshAll();
  return {};
}

// ---------------------------------------------------------------- matches (captains)

const hhmm = z.string().regex(/^\d{2}:\d{2}$/, "Use a time like 18:30.");
const matchSchema = z.object({
  seasonId: z.string().uuid(),
  id: z.string().uuid().optional().or(z.literal("")),
  opponent: z.string().min(1, "Enter the opponent."),
  matchDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date."),
  startTime: hhmm,
  endTime: hhmm.or(z.literal("")),
  arriveBy: hhmm.or(z.literal("")),
  isHome: z.enum(["home", "away"]),
  locationName: z.string(),
  address: z.string(),
  courtsConfirmed: z.string().optional(),
  notes: z.string().max(2000),
  courts: z.string(),
});
const courtsSchema = z.array(
  z.object({ label: z.string().trim(), startTime: z.string(), endTime: z.string() }),
);

export async function saveMatch(_prev: FormState, form: FormData): Promise<FormState> {
  const raw = Object.fromEntries([...form.entries()].map(([k, v]) => [k, str(v)]));
  const parsed = matchSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const v = parsed.data;
  let me;
  try {
    me = await requireCaptain(v.seasonId);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const courtsParsed = courtsSchema.safeParse(JSON.parse(v.courts || "[]"));
  if (!courtsParsed.success) return { error: "Check the court rows." };
  const courts = courtsParsed.data.filter((c) => c.label);

  const { team, base } = await seasonById(v.seasonId);
  const home = v.isHome === "home";
  const values = {
    seasonId: v.seasonId,
    opponent: v.opponent,
    matchDate: v.matchDate,
    startTime: v.startTime,
    endTime: v.endTime || null,
    arriveBy: v.arriveBy || null,
    isHome: home,
    locationName: v.locationName || (home ? team.homeVenueName : ""),
    address: v.address || (home ? team.homeAddress : ""),
    courtsConfirmed: v.courtsConfirmed === "on" && courts.length > 0,
    notes: v.notes,
    updatedAt: new Date(),
  };

  const d = await db();
  let matchId = v.id || "";
  if (matchId) {
    const existing = (await d.select().from(schema.matches).where(eq(schema.matches.id, matchId)).limit(1))[0];
    if (!existing || existing.seasonId !== v.seasonId) return { error: "That match isn't on this season." };
    await d.update(schema.matches).set(values).where(eq(schema.matches.id, matchId));
    await d.delete(schema.matchCourts).where(eq(schema.matchCourts.matchId, matchId));
  } else {
    const [m] = await d.insert(schema.matches).values(values).returning({ id: schema.matches.id });
    matchId = m.id;
  }
  if (courts.length) {
    await d.insert(schema.matchCourts).values(
      courts.map((c, i) => ({
        matchId,
        label: c.label,
        startTime: c.startTime || null,
        endTime: c.endTime || null,
        sort: i,
      })),
    );
  }
  await audit(v.seasonId, me.id, v.id ? "match.updated" : "match.created", {
    matchId,
    opponent: v.opponent,
    date: v.matchDate,
  });
  refreshAll();
  redirect(`${base}/manage/matches/${matchId}?saved=1`);
}

export async function deleteMatch(form: FormData) {
  const matchId = str(form.get("matchId"));
  const d = await db();
  const match = (await d.select().from(schema.matches).where(eq(schema.matches.id, matchId)).limit(1))[0];
  if (!match) return;
  const me = await requireCaptain(match.seasonId);
  await d.delete(schema.matches).where(eq(schema.matches.id, matchId));
  await audit(match.seasonId, me.id, "match.deleted", { opponent: match.opponent, date: match.matchDate });
  const { base } = await seasonById(match.seasonId);
  refreshAll();
  redirect(`${base}/manage/matches`);
}

// ---------------------------------------------------------------- roster (captains)

const personFields = z.object({
  name: z.string().min(2, "Enter a name."),
  ntrp: z.string().regex(/^(\d(\.\d)?)?$/, "NTRP looks like 3.5."),
  email: z.string().email("That email doesn't look right.").or(z.literal("")),
  phone: z.string().max(40),
});

export async function addPlayer(_prev: FormState, form: FormData): Promise<FormState> {
  const seasonId = str(form.get("seasonId"));
  let me;
  try {
    me = await requireCaptain(seasonId);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const d = await db();
  const existingId = str(form.get("existingPersonId"));
  let personId: string;
  let name: string;
  if (existingId) {
    const p = (await d.select().from(schema.people).where(eq(schema.people.id, existingId)).limit(1))[0];
    if (!p) return { error: "That person wasn't found." };
    personId = p.id;
    name = p.name;
  } else {
    const parsed = personFields.safeParse({ name: str(form.get("name")), ntrp: str(form.get("ntrp")), email: str(form.get("email")), phone: str(form.get("phone")) });
    if (!parsed.success) return { error: parsed.error.issues[0]?.message };
    const [p] = await d
      .insert(schema.people)
      .values({ name: parsed.data.name, ntrp: parsed.data.ntrp || null, email: parsed.data.email || null, phone: parsed.data.phone || null })
      .returning();
    personId = p.id;
    name = p.name;
  }
  const role = str(form.get("role")) === "captain" ? "captain" : "player";
  await d.insert(schema.seasonMembers).values({ seasonId, personId, role }).onConflictDoNothing();
  await audit(seasonId, me.id, "roster.added", { personId, name, role });
  refreshAll();
  return { ok: `${name} added.` };
}

export async function updatePlayer(_prev: FormState, form: FormData): Promise<FormState> {
  const seasonId = str(form.get("seasonId"));
  const personId = str(form.get("personId"));
  let me;
  try {
    me = await requireCaptain(seasonId);
  } catch (e) {
    return { error: (e as Error).message };
  }
  if (!(await roleIn(seasonId, personId))) return { error: "That player isn't on this roster." };
  const parsed = personFields.safeParse({ name: str(form.get("name")), ntrp: str(form.get("ntrp")), email: str(form.get("email")), phone: str(form.get("phone")) });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const d = await db();
  await d
    .update(schema.people)
    .set({ name: parsed.data.name, ntrp: parsed.data.ntrp || null, email: parsed.data.email || null, phone: parsed.data.phone || null })
    .where(eq(schema.people.id, personId));
  const role = str(form.get("role")) === "captain" ? "captain" : "player";
  await d
    .update(schema.seasonMembers)
    .set({ role })
    .where(and(eq(schema.seasonMembers.seasonId, seasonId), eq(schema.seasonMembers.personId, personId)));
  await audit(seasonId, me.id, "roster.updated", { personId, name: parsed.data.name, role });
  refreshAll();
  return { ok: "Saved." };
}

export async function resetPin(form: FormData) {
  const seasonId = str(form.get("seasonId"));
  const personId = str(form.get("personId"));
  const me = await requireCaptain(seasonId);
  if (!(await roleIn(seasonId, personId))) throw new Error("That player isn't on this roster.");
  const d = await db();
  await d
    .update(schema.people)
    .set({ pinHash: null, pinSetAt: null, failedPinAttempts: 0, lockedUntil: null })
    .where(eq(schema.people.id, personId));
  // Sign them out everywhere; they'll choose a new PIN next time.
  await d.delete(schema.sessions).where(eq(schema.sessions.personId, personId));
  await audit(seasonId, me.id, "pin.reset", { personId });
  refreshAll();
}

export async function removeFromSeason(form: FormData) {
  const seasonId = str(form.get("seasonId"));
  const personId = str(form.get("personId"));
  const me = await requireCaptain(seasonId);
  const d = await db();
  await d
    .delete(schema.seasonMembers)
    .where(and(eq(schema.seasonMembers.seasonId, seasonId), eq(schema.seasonMembers.personId, personId)));
  // Drop their answers for this season's matches too.
  const ids = (await d.select({ id: schema.matches.id }).from(schema.matches).where(eq(schema.matches.seasonId, seasonId))).map((m) => m.id);
  if (ids.length) {
    await d
      .delete(schema.availability)
      .where(and(eq(schema.availability.personId, personId), inArray(schema.availability.matchId, ids)));
  }
  await audit(seasonId, me.id, "roster.removed", { personId });
  refreshAll();
}

// ---------------------------------------------------------------- seasons & teams

export async function updateSeason(_prev: FormState, form: FormData): Promise<FormState> {
  const seasonId = str(form.get("seasonId"));
  let me;
  try {
    me = await requireCaptain(seasonId);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const name = str(form.get("name"));
  const needed = Number(str(form.get("playersNeeded")));
  if (name.length < 2) return { error: "Enter the season name." };
  if (!Number.isInteger(needed) || needed < 1 || needed > 30) return { error: "Players needed should be 1–30." };
  const { team } = await seasonById(seasonId);
  const d = await db();
  await d.update(schema.seasons).set({ name, playersNeeded: needed }).where(eq(schema.seasons.id, seasonId));
  await d
    .update(schema.teams)
    .set({
      name: str(form.get("teamName")) || team.name,
      homeVenueName: str(form.get("homeVenueName")),
      homeAddress: str(form.get("homeAddress")),
    })
    .where(eq(schema.teams.id, team.id));
  await audit(seasonId, me.id, "season.updated", { name, playersNeeded: needed });
  refreshAll();
  return { ok: "Saved." };
}

export async function createSeason(_prev: FormState, form: FormData): Promise<FormState> {
  const fromSeasonId = str(form.get("seasonId"));
  let me;
  try {
    me = await requireCaptain(fromSeasonId);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const name = str(form.get("name"));
  if (name.length < 2) return { error: "Enter the new season's name, e.g. Summer 2027." };
  const slug = slugify(name);
  const { team, season: from } = await seasonById(fromSeasonId);
  const d = await db();
  const clash = await d
    .select({ id: schema.seasons.id })
    .from(schema.seasons)
    .where(and(eq(schema.seasons.teamId, team.id), eq(schema.seasons.slug, slug)))
    .limit(1);
  if (clash.length) return { error: "This team already has a season with that name." };
  const makeCurrent = form.get("makeCurrent") === "on";
  if (makeCurrent) await d.update(schema.seasons).set({ isCurrent: false }).where(eq(schema.seasons.teamId, team.id));
  const [season] = await d
    .insert(schema.seasons)
    .values({ teamId: team.id, slug, name, playersNeeded: from.playersNeeded, isCurrent: makeCurrent })
    .returning();
  if (form.get("copyRoster") === "on") {
    await d.execute(sql`
      insert into season_members (season_id, person_id, role)
      select ${season.id}, person_id, role from season_members where season_id = ${fromSeasonId}
      on conflict do nothing`);
  } else {
    await d.insert(schema.seasonMembers).values({ seasonId: season.id, personId: me.id, role: "captain" }).onConflictDoNothing();
  }
  await audit(season.id, me.id, "season.created", { name, from: from.name });
  refreshAll();
  redirect(`/${team.slug}/${season.slug}/manage`);
}

export async function makeSeasonCurrent(form: FormData) {
  const seasonId = str(form.get("seasonId"));
  const me = await requireCaptain(seasonId);
  const { team, base } = await seasonById(seasonId);
  const d = await db();
  await d.update(schema.seasons).set({ isCurrent: false }).where(eq(schema.seasons.teamId, team.id));
  await d.update(schema.seasons).set({ isCurrent: true }).where(eq(schema.seasons.id, seasonId));
  await audit(seasonId, me.id, "season.made_current");
  refreshAll();
  redirect(`${base}/manage/season`);
}

export async function createTeam(_prev: FormState, form: FormData): Promise<FormState> {
  const me = await getCurrentPerson();
  if (!me?.isAdmin) return { error: "Only site admins can add teams." };
  const name = str(form.get("teamName"));
  const seasonName = str(form.get("seasonName"));
  if (name.length < 2 || seasonName.length < 2) return { error: "Enter the team and first season names." };
  const slug = slugify(str(form.get("slug")) || name);
  const d = await db();
  if ((await d.select({ id: schema.teams.id }).from(schema.teams).where(eq(schema.teams.slug, slug)).limit(1)).length) {
    return { error: `The address /${slug} is taken. Pick another.` };
  }
  const [team] = await d
    .insert(schema.teams)
    .values({ slug, name, homeVenueName: str(form.get("homeVenueName")), homeAddress: str(form.get("homeAddress")) })
    .returning();
  const [season] = await d
    .insert(schema.seasons)
    .values({ teamId: team.id, slug: slugify(seasonName), name: seasonName, isCurrent: true })
    .returning();
  await d.insert(schema.seasonMembers).values({ seasonId: season.id, personId: me.id, role: "captain" });
  await audit(season.id, me.id, "team.created", { name });
  refreshAll();
  redirect(`/${team.slug}/${season.slug}/manage`);
}
