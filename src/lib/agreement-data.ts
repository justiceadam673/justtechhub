import "server-only";
import { randomBytes } from "node:crypto";
import type { Agreement } from "./agreements";
import { db, hasDatabase, type Sql } from "./db";

export type NewAgreement = Pick<
  Agreement,
  | "lead_id"
  | "package_id"
  | "title"
  | "scope"
  | "price_minor"
  | "discount_minor"
  | "currency"
  | "plan"
  | "delivery"
  | "terms"
  | "company_name"
  | "client_name"
  | "client_business"
  | "client_email"
  | "client_phone"
>;

export const agreementPath = (token: string) => `/agreement/${token}`;

export async function insertAgreement(sql: Sql, values: NewAgreement): Promise<{ id: number; token: string }> {
  const token = randomBytes(24).toString("base64url");
  const [row] = await sql<{ id: number }[]>`INSERT INTO agreements ${sql({ ...values, token })} RETURNING id`;
  return { id: row.id, token };
}

export async function getAgreements(leadId?: number): Promise<Agreement[]> {
  const sql = await db();
  return sql<Agreement[]>`SELECT * FROM agreements ${leadId ? sql`WHERE lead_id = ${leadId}` : sql``}
    ORDER BY array_position(ARRAY['signed','sent','accepted','withdrawn'], status), id DESC`;
}

export async function getAgreement(id: number): Promise<Agreement | undefined> {
  const sql = await db();
  const [row] = await sql<Agreement[]>`SELECT * FROM agreements WHERE id = ${id}`;
  return row;
}

/** What a client's private link opens. */
export async function readAgreement(token: string): Promise<Agreement | undefined> {
  if (!hasDatabase() || !/^[\w-]{32}$/.test(token)) return undefined;
  const sql = await db();
  const [row] = await sql<Agreement[]>`SELECT * FROM agreements WHERE token = ${token}`;
  return row;
}
