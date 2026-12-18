import "server-only";
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { and, eq, gt } from "drizzle-orm";
import { getDb, schema } from "@/db";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_COOKIE = "st_session";
/** Browsers cap cookie lifetimes at 400 days. Each visit pushes it out again. */
const SESSION_DAYS = 400;
export const MAX_PIN_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;

export function isValidPin(pin: string) {
  return /^\d{4}$/.test(pin);
}

export async function hashPin(pin: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(pin, salt, 32);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPin(pin: string, stored: string) {
  const [, saltB64, hashB64] = stored.split("$");
  if (!saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(pin, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

function tokenId(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function expiry() {
  return new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
}

async function writeCookie(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

/** Remember this device as `personId`. Call only from a Server Action or Route Handler. */
export async function startSession(personId: string) {
  const db = await getDb();
  const token = randomBytes(32).toString("base64url");
  const ua = (await headers()).get("user-agent")?.slice(0, 300) ?? null;
  await db.insert(schema.sessions).values({ id: tokenId(token), personId, userAgent: ua, expiresAt: expiry() });
  await writeCookie(token);
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(schema.sessions).where(eq(schema.sessions.id, tokenId(token)));
  }
  jar.delete(SESSION_COOKIE);
}

/** Push the cookie's expiry out again. Call from Server Actions. */
export async function refreshSessionCookie() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await writeCookie(token);
}

export type CurrentPerson = { id: string; name: string; isAdmin: boolean };

/** The person this device is signed in as, or null. Cached per request. */
export const getCurrentPerson = cache(async (): Promise<CurrentPerson | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const id = tokenId(token);
  const rows = await db
    .select({
      personId: schema.people.id,
      name: schema.people.name,
      isAdmin: schema.people.isAdmin,
      lastSeenAt: schema.sessions.lastSeenAt,
    })
    .from(schema.sessions)
    .innerJoin(schema.people, eq(schema.people.id, schema.sessions.personId))
    .where(and(eq(schema.sessions.id, id), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  // Slide the server-side expiry at most once a day.
  if (Date.now() - row.lastSeenAt.getTime() > 24 * 60 * 60 * 1000) {
    await db
      .update(schema.sessions)
      .set({ lastSeenAt: new Date(), expiresAt: expiry() })
      .where(eq(schema.sessions.id, id));
  }
  return { id: row.personId, name: row.name, isAdmin: row.isAdmin };
});
