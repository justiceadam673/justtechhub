import "server-only";
import { headers } from "next/headers";
import { db } from "./db";

/** Counts attempts in the database, so the limit holds across servers. Returns false once `limit` is passed. */
export async function withinLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const sql = await db();
  const [row] = await sql`
    INSERT INTO rate_limits (key, count, reset_at) VALUES (${key}, 1, now() + ${windowSeconds}::int * interval '1 second')
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.reset_at < now() THEN 1 ELSE rate_limits.count + 1 END,
      reset_at = CASE WHEN rate_limits.reset_at < now() THEN excluded.reset_at ELSE rate_limits.reset_at END
    RETURNING count`;
  if (Math.random() < 0.02) await sql`DELETE FROM rate_limits WHERE reset_at < now()`;
  return row.count <= limit;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}
