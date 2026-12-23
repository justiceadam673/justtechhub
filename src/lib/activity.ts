import "server-only";
import type { User } from "./auth";
import { db } from "./db";

/** Notes who did something that matters to the business. Leadership reads these under Activity. */
export async function logActivity(user: User, body: string, href: string | null = null) {
  const sql = await db();
  await sql`INSERT INTO activity (user_id, body, href) VALUES (${user.id}, ${body}, ${href})`;
}
