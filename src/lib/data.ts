import "server-only";
import { db, hasDatabase } from "./db";
import { DEFAULT_SETTINGS, PLACEHOLDER_PACKAGES } from "./defaults";
import type { Client, Installment, Lead, Package, Payment, Project, Settings } from "./types";

export async function getSettings(): Promise<Settings> {
  if (!hasDatabase()) return DEFAULT_SETTINGS;
  const sql = await db();
  const rows = await sql<{ key: string; value: string }[]>`SELECT key, value FROM settings WHERE key NOT LIKE '\\_%'`;
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
}

export async function getPackages(publishedOnly = false): Promise<Package[]> {
  if (!hasDatabase()) return PLACEHOLDER_PACKAGES;
  const sql = await db();
  return sql<Package[]>`SELECT * FROM packages ${publishedOnly ? sql`WHERE published` : sql``} ORDER BY sort, id`;
}

export async function getLeads(): Promise<Lead[]> {
  const sql = await db();
  return sql<Lead[]>`SELECT * FROM leads ORDER BY next_follow_up NULLS LAST, created_at DESC`;
}

export async function getLead(id: number): Promise<Lead | undefined> {
  const sql = await db();
  const [row] = await sql<Lead[]>`SELECT * FROM leads WHERE id = ${id}`;
  return row;
}

export async function getLeadNotes(leadId: number) {
  const sql = await db();
  return sql<{ id: number; body: string; created_at: Date }[]>`
    SELECT id, body, created_at FROM lead_notes WHERE lead_id = ${leadId} ORDER BY id DESC`;
}

export async function getClients() {
  const sql = await db();
  return sql<(Client & { projects: number; agreed: number; paid: number })[]>`
    SELECT c.*, count(p.id) AS projects, coalesce(sum(p.price_minor), 0)::bigint AS agreed,
      coalesce(sum((SELECT sum(y.amount_minor) FROM payments y JOIN installments i ON i.id = y.installment_id WHERE i.project_id = p.id)), 0)::bigint AS paid
    FROM clients c LEFT JOIN projects p ON p.client_id = c.id AND p.status <> 'cancelled'
    GROUP BY c.id ORDER BY c.name`;
}

export async function getClient(id: number): Promise<Client | undefined> {
  const sql = await db();
  const [row] = await sql<Client[]>`SELECT * FROM clients WHERE id = ${id}`;
  return row;
}

export type ProjectRow = Project & { client_name: string; client_business: string; paid_minor: number };

export async function getProjects(clientId?: number): Promise<ProjectRow[]> {
  const sql = await db();
  return sql<ProjectRow[]>`
    SELECT p.*, c.name AS client_name, c.business AS client_business,
      coalesce((SELECT sum(y.amount_minor) FROM payments y JOIN installments i ON i.id = y.installment_id WHERE i.project_id = p.id), 0)::bigint AS paid_minor
    FROM projects p JOIN clients c ON c.id = p.client_id
    ${clientId ? sql`WHERE p.client_id = ${clientId}` : sql``}
    ORDER BY array_position(ARRAY['in_progress','awaiting_payment','completed','cancelled'], p.status), p.deadline NULLS LAST, p.id DESC`;
}

export async function getProject(id: number): Promise<Project | undefined> {
  const sql = await db();
  const [row] = await sql<Project[]>`SELECT * FROM projects WHERE id = ${id}`;
  return row;
}

export async function getInstallments(projectId: number): Promise<Installment[]> {
  const sql = await db();
  return sql<Installment[]>`
    SELECT i.*, coalesce((SELECT sum(amount_minor) FROM payments WHERE installment_id = i.id), 0)::bigint AS paid_minor
    FROM installments i WHERE i.project_id = ${projectId} ORDER BY i.seq`;
}

export async function getProjectPayments(projectId: number): Promise<Payment[]> {
  const sql = await db();
  return sql<Payment[]>`
    SELECT y.* FROM payments y JOIN installments i ON i.id = y.installment_id
    WHERE i.project_id = ${projectId} ORDER BY y.paid_on, y.id`;
}

export type OwedRow = Installment & { title: string; client_name: string };

/** Every instalment still to be collected on projects that are going ahead. */
export async function getOwed(): Promise<OwedRow[]> {
  const sql = await db();
  return sql<OwedRow[]>`
    SELECT * FROM (
      SELECT i.*, p.title, c.name AS client_name,
        coalesce((SELECT sum(amount_minor) FROM payments WHERE installment_id = i.id), 0)::bigint AS paid_minor
      FROM installments i JOIN projects p ON p.id = i.project_id JOIN clients c ON c.id = p.client_id
      WHERE p.status <> 'cancelled'
    ) t WHERE paid_minor < amount_minor ORDER BY due_date NULLS LAST, project_id, seq`;
}

export async function getReceived() {
  const sql = await db();
  return sql<(Payment & { label: string; title: string; project_id: number; client_name: string })[]>`
    SELECT y.*, i.label, p.title, p.id AS project_id, c.name AS client_name
    FROM payments y JOIN installments i ON i.id = y.installment_id JOIN projects p ON p.id = i.project_id JOIN clients c ON c.id = p.client_id
    ORDER BY y.paid_on DESC, y.id DESC`;
}
