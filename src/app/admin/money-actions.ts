"use server";

import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
import { logActivity } from "@/lib/activity";
import { requireUser } from "@/lib/auth";
import { formatMonth, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { day, link, money, optionalId, optionalMoney, read, refresh, required } from "@/lib/forms";
import { formatMoney } from "@/lib/money";
import { canSeeProject } from "@/lib/staff-data";
import { EXPENSE_CATEGORIES } from "@/lib/staff-types";
import { isLeader, mayDecide } from "@/lib/teams";

/* --------------------------------------------------------------- expenses */

const expenseFields = z
  .object({
    title: required("What you paid for"),
    category: z.enum(EXPENSE_CATEGORIES),
    amount_minor: money,
    spent_on: day,
    project_id: optionalId,
    receipt_url: link,
  })
  .strip();

export async function submitExpense(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const { value, error } = read(expenseFields, data);
  if (error !== undefined) return { error };
  if (value.spent_on > today()) return { error: "The date can’t be in the future." };
  if (value.project_id && !(await canSeeProject(user, value.project_id))) return { error: "You don’t work on that project." };
  const sql = await db();
  await sql`INSERT INTO expenses ${sql({ ...value, user_id: user.id })}`;
  refresh();
  return { ok: "Sent for approval." };
}

export async function withdrawExpense(id: number): Promise<ActionResult> {
  const user = await requireUser();
  const sql = await db();
  const [gone] = await sql`DELETE FROM expenses WHERE id = ${id} AND user_id = ${user.id} AND status = 'submitted' RETURNING id`;
  if (!gone) return { error: "This has already been decided." };
  refresh();
  return { ok: "Removed." };
}

export async function decideExpense(id: number, approve: boolean): Promise<ActionResult> {
  const user = await requireUser("money");
  const sql = await db();
  const [expense] = await sql`SELECT user_id, title, amount_minor FROM expenses WHERE id = ${id}`;
  if (!expense) return { error: "This expense no longer exists." };
  if (!mayDecide(user, "money", expense.user_id)) return { error: "Someone else has to approve your own expense." };
  const [done] = await sql`UPDATE expenses SET status = ${approve ? "approved" : "declined"}, decided_by = ${user.id}
    WHERE id = ${id} AND status = 'submitted' RETURNING id`;
  if (!done) return { error: "Someone has already decided this." };
  const { currency } = await getSettings();
  await logActivity(user, `${approve ? "Approved" : "Declined"} ${formatMoney(expense.amount_minor, currency)} for ${expense.title}`, "/admin/expenses");
  refresh();
  return { ok: approve ? "Approved." : "Declined." };
}

export async function payExpense(id: number): Promise<ActionResult> {
  const user = await requireUser("money");
  const sql = await db();
  const [done] = await sql`UPDATE expenses SET status = 'paid', paid_on = ${today()} WHERE id = ${id} AND status = 'approved'
    RETURNING title, amount_minor`;
  if (!done) return { error: "Only an approved expense can be paid." };
  const { currency } = await getSettings();
  await logActivity(user, `Paid ${formatMoney(done.amount_minor, currency)} for ${done.title}`, "/admin/expenses");
  refresh();
  return { ok: "Marked as paid." };
}

/* --------------------------------------------------------------- salaries */

const OWN_SALARY = "Someone in Leadership has to change your own salary.";

export async function setSalary(id: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("money");
  if (id === user.id && !isLeader(user)) return { error: OWN_SALARY };
  const { value, error } = read(z.object({ salary_minor: optionalMoney }), data);
  if (error !== undefined) return { error };
  const sql = await db();
  const [person] = await sql`UPDATE users SET salary_minor = ${value.salary_minor} WHERE id = ${id} RETURNING name, email`;
  if (!person) return { error: "This person no longer exists." };
  await logActivity(user, `Changed the salary of ${person.name || person.email}`, "/admin/salaries");
  refresh();
  return { ok: "Saved." };
}

const monthField = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/);

/** Records this month's agreed salary as paid. Later changes to the salary leave it as it was. */
export async function paySalary(id: number, month: string): Promise<ActionResult> {
  const user = await requireUser("money");
  const period = monthField.parse(month);
  if (period > today().slice(0, 7)) return { error: "That month hasn’t started yet." };
  const sql = await db();
  const [paid] = await sql`INSERT INTO salary_payments (user_id, month, amount_minor, paid_on)
    SELECT id, ${period}, salary_minor, ${today()} FROM users WHERE id = ${id} AND active AND salary_minor IS NOT NULL
    ON CONFLICT DO NOTHING RETURNING amount_minor`;
  if (!paid) return { error: "Set a salary first, or check that it isn’t already paid." };
  const [person] = await sql`SELECT coalesce(nullif(name, ''), email) AS name FROM users WHERE id = ${id}`;
  await logActivity(user, `Paid the ${formatMonth(period)} salary of ${person.name}`, `/admin/salaries?month=${period}`);
  refresh();
  return { ok: "Marked as paid." };
}

export async function undoSalary(id: number, month: string): Promise<ActionResult> {
  const user = await requireUser("money");
  const period = monthField.parse(month);
  const sql = await db();
  const [gone] = await sql`DELETE FROM salary_payments s USING users u WHERE s.user_id = ${id} AND s.month = ${period} AND u.id = s.user_id
    RETURNING coalesce(nullif(u.name, ''), u.email) AS name`;
  if (gone) await logActivity(user, `Undid the ${formatMonth(period)} salary payment of ${gone.name}`, `/admin/salaries?month=${period}`);
  refresh();
  return { ok: "Undone." };
}
