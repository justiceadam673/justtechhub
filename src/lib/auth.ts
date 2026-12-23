import "server-only";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, hasDatabase } from "./db";
import { type Area, can, type TeamId } from "./teams";

const COOKIE = "jth_session";
const SESSION_DAYS = 7;
const scrypt = promisify<string, Buffer, number, Buffer>(crypto.scrypt);

export interface User {
  id: number;
  email: string;
  /** The email address until a name is given. */
  name: string;
  job_title: string;
  phone: string;
  teams: TeamId[];
}

const digest = (token: string) => crypto.createHash("sha256").update(token).digest("hex");

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  return `${salt.toString("hex")}.${(await scrypt(password, salt, 64)).toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(".");
  const expected = Buffer.from(hash, "hex");
  return crypto.timingSafeEqual(expected, await scrypt(password, Buffer.from(salt, "hex"), expected.length));
}

/** Creates the owner account from ADMIN_EMAIL and ADMIN_PASSWORD, only while no account exists. */
export async function ensureOwner() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || password.length < 10) return;
  const sql = await db();
  const [{ n }] = await sql`SELECT count(*) AS n FROM users`;
  if (n > 0) return;
  await sql`INSERT INTO users (email, password_hash, teams) VALUES (${email}, ${await hashPassword(password)}, '{leadership}') ON CONFLICT DO NOTHING`;
}

export async function startSession(userId: number) {
  const sql = await db();
  const token = crypto.randomBytes(32).toString("base64url");
  await sql`DELETE FROM sessions WHERE expires_at < now()`;
  await sql`INSERT INTO sessions (token_hash, user_id, expires_at)
    VALUES (${digest(token)}, ${userId}, now() + ${SESSION_DAYS}::int * interval '1 day')`;
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) {
    const sql = await db();
    await sql`DELETE FROM sessions WHERE token_hash = ${digest(token)}`;
  }
  store.delete(COOKIE);
}

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !hasDatabase()) return null;
  const sql = await db();
  const [user] = await sql<User[]>`
    SELECT u.id, u.email, coalesce(nullif(u.name, ''), u.email) AS name, u.job_title, u.phone, u.teams FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${digest(token)} AND s.expires_at > now() AND u.active`;
  return user ?? null;
});

/**
 * Call first in every private page and server action. With no areas any employee gets in.
 * With areas, only people whose teams have at least one of them do.
 */
export async function requireUser(...areas: Area[]): Promise<User> {
  const user = (await currentUser()) ?? redirect("/admin/login");
  if (areas.length && !can(user, ...areas)) redirect("/admin");
  return user;
}

const INVITE_DAYS = 7;

/** Makes a link for choosing a password. Any earlier link for the same person stops working. */
export async function createInvite(userId: number): Promise<string> {
  const sql = await db();
  const token = crypto.randomBytes(32).toString("base64url");
  await sql`INSERT INTO invites (user_id, token_hash, expires_at)
    VALUES (${userId}, ${digest(token)}, now() + ${INVITE_DAYS}::int * interval '1 day')
    ON CONFLICT (user_id) DO UPDATE SET token_hash = excluded.token_hash, expires_at = excluded.expires_at`;
  return `/admin/join/${token}`;
}

export async function readInvite(token: string) {
  if (!hasDatabase()) return undefined;
  const sql = await db();
  const [person] = await sql<{ email: string; name: string }[]>`
    SELECT u.email, u.name FROM invites i JOIN users u ON u.id = i.user_id
    WHERE i.token_hash = ${digest(token)} AND i.expires_at > now() AND u.active`;
  return person;
}

/** Uses up the link, sets the password and signs out every other device. Returns the person's id. */
export async function acceptInvite(token: string, password: string): Promise<number | null> {
  const sql = await db();
  const hash = await hashPassword(password);
  return sql.begin(async (tx) => {
    const [invite] = await tx`DELETE FROM invites i USING users u
      WHERE i.token_hash = ${digest(token)} AND i.expires_at > now() AND u.id = i.user_id AND u.active RETURNING i.user_id`;
    if (!invite) return null;
    await tx`UPDATE users SET password_hash = ${hash} WHERE id = ${invite.user_id}`;
    await tx`DELETE FROM sessions WHERE user_id = ${invite.user_id}`;
    return invite.user_id as number;
  });
}
