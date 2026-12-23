import "server-only";
import type { TransactionSql } from "postgres";
import { PLANS, type PlanId, splitPrice } from "./plans";

/** Finds the client with this email address, or adds them. */
export async function findOrAddClient(tx: TransactionSql, who: { name: string; business: string; email: string; phone: string }): Promise<number> {
  const [known] = who.email ? await tx`SELECT id FROM clients WHERE lower(email) = lower(${who.email}) LIMIT 1` : [];
  if (known) return known.id;
  const [row] = await tx`INSERT INTO clients (name, business, email, phone) VALUES (${who.name}, ${who.business}, ${who.email}, ${who.phone}) RETURNING id`;
  return row.id;
}

/** Adds a project with its price split into instalments. Only the first has a due date to begin with. */
export async function addProject(
  tx: TransactionSql,
  project: { client_id: number; package_id: number | null; title: string; summary: string; price_minor: number; plan: PlanId },
  firstDue: string,
): Promise<number> {
  const [row] = await tx`INSERT INTO projects ${tx(project)} RETURNING id`;
  const amounts = splitPrice(project.price_minor, project.plan);
  for (const [i, part] of PLANS[project.plan].parts.entries()) {
    await tx`INSERT INTO installments (project_id, seq, label, percent, amount_minor, due_date)
      VALUES (${row.id}, ${i + 1}, ${part.label}, ${part.percent}, ${amounts[i]}, ${i === 0 ? firstDue : null})`;
  }
  return row.id;
}
