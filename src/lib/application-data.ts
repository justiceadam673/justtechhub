import "server-only";
import { db, hasDatabase } from "./db";
import type { Answers } from "./project-form";
import type { Quote } from "./quote";

export interface Application {
  lead_id: number;
  token: string;
  answers: Answers;
  /** The estimate the client saw when they sent the form. */
  quote: Quote;
  currency: string;
  /** How much the client asked to have taken off. */
  discount_minor: number | null;
  created_at: Date;
}

export const planPath = (token: string) => `/plan/${token}`;

export async function getApplication(leadId: number): Promise<Application | undefined> {
  const sql = await db();
  const [row] = await sql<Application[]>`SELECT * FROM applications WHERE lead_id = ${leadId}`;
  return row;
}

/** What a client's private link opens. */
export async function readApplication(token: string): Promise<(Application & { name: string; agreement: string | null }) | undefined> {
  if (!hasDatabase() || !/^[\w-]{32}$/.test(token)) return undefined;
  const sql = await db();
  const [row] = await sql<(Application & { name: string; agreement: string | null })[]>`
    SELECT a.*, l.name,
      (SELECT g.token FROM agreements g WHERE g.lead_id = l.id AND g.status <> 'withdrawn' ORDER BY g.id DESC LIMIT 1) AS agreement
    FROM applications a JOIN leads l ON l.id = a.lead_id WHERE a.token = ${token}`;
  return row;
}

/** Discounts clients have asked for that nobody has answered with an agreement yet. */
export async function getDiscountRequests() {
  const sql = await db();
  return sql<{ lead_id: number; name: string }[]>`
    SELECT a.lead_id, l.name FROM applications a JOIN leads l ON l.id = a.lead_id
    WHERE a.discount_minor IS NOT NULL AND l.stage IN ('new', 'contacted')
      AND NOT EXISTS (SELECT 1 FROM agreements g WHERE g.lead_id = l.id AND g.status <> 'withdrawn')
    ORDER BY a.created_at`;
}
