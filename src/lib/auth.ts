import "server-only";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, hasDatabase } from "./db";

const COOKIE = "jth_session";
const SESSION_DAYS = 7;
const scrypt = promisify<string, Buffer, number, Buffer>(crypto.scrypt);

export interface User {
  id: number;
  email: string;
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
  await sql`INSERT INTO users (email, password_hash) VALUES (${email}, ${await hashPassword(password)}) ON CONFLICT DO NOTHING`;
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
    SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${digest(token)} AND s.expires_at > now()`;
  return user ?? null;
});

/** Call first in every private page and server action. */
export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? redirect("/admin/login");
}
