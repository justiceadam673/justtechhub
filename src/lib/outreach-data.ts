import "server-only";
import type { User } from "./auth";
import { getSettings } from "./data";
import { today } from "./dates";
import { db } from "./db";
import { salesMailbox } from "./gmail";
import { type Channel, contactKeys, DEFAULT_TEMPLATES, type Kit, type Offer, senderName, type Templates } from "./sales-message";
import { SITE_URL } from "./site-url";
import { getWork } from "./work-data";

interface SalesSettings {
  templates: Templates;
  offer: Offer;
  /** Goes up when the first wording is put back, so the open form shows it. */
  resets: number;
}

/** What the owner chose, until another discount is saved. */
const STARTING_OFFER: Offer = { percent: 10, days: 7 };

/** Under a name starting with "_", so getSettings() never hands it to the public website. */
const KEY = "_sales_message";

export async function getSalesSettings(): Promise<SalesSettings> {
  const sql = await db();
  const [row] = await sql<{ value: string }[]>`SELECT value FROM settings WHERE key = ${KEY}`;
  const saved: Partial<SalesSettings> = row ? JSON.parse(row.value) : {};
  return { templates: { ...DEFAULT_TEMPLATES, ...saved.templates }, offer: saved.offer ?? STARTING_OFFER, resets: saved.resets ?? 0 };
}

export async function saveSalesSettings(settings: SalesSettings) {
  const sql = await db();
  await sql`INSERT INTO settings (key, value) VALUES (${KEY}, ${JSON.stringify(settings)}) ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
}

export async function getKit(user: User): Promise<Kit> {
  const [{ templates, offer }, { company_name }, work] = await Promise.all([getSalesSettings(), getSettings(), getWork()]);
  return {
    templates,
    offer,
    today: today(),
    sender: senderName(user.name, company_name),
    mailbox: salesMailbox(),
    siteUrl: SITE_URL,
    work: work.map(({ slug, name, what }) => ({ slug, name, what })),
  };
}

/** Which of these contacts asked not to be written to. */
export async function stoppedContacts(keys: string[]): Promise<Set<string>> {
  if (!keys.length) return new Set();
  const sql = await db();
  const rows = await sql<{ contact: string }[]>`SELECT contact FROM outreach_stops WHERE contact = ANY(${keys})`;
  return new Set(rows.map((r) => r.contact));
}

export const hasStopped = async (c: Parameters<typeof contactKeys>[0]) => (await stoppedContacts(contactKeys(c))).size > 0;

export interface Written {
  channels: Channel[];
  /** The day of the first message. */
  first: string;
}

/** How and since when each lead has been written to. */
export async function getWritten(leadIds: number[]): Promise<Map<number, Written>> {
  if (!leadIds.length) return new Map();
  const sql = await db();
  const rows = await sql<(Written & { lead_id: number })[]>`
    SELECT lead_id, array_agg(DISTINCT channel) AS channels, min((opened_at AT TIME ZONE 'Africa/Lagos')::date) AS first FROM outreach WHERE lead_id = ANY(${leadIds}) GROUP BY lead_id`;
  return new Map(rows.map((r) => [r.lead_id, { channels: r.channels, first: r.first }]));
}

/** How many businesses this person has written to today. */
export async function writtenToday(userId: number): Promise<number> {
  const sql = await db();
  const [{ n }] = await sql`SELECT count(DISTINCT lead_id) AS n FROM outreach
    WHERE user_id = ${userId} AND (opened_at AT TIME ZONE 'Africa/Lagos')::date = ${today()}`;
  return n;
}
