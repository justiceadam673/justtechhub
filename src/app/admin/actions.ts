"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
import { endSession, ensureOwner, hashPassword, requireUser, sendPasswordReset, startSession, verifyPassword } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { canSendAlerts, saveAlertAddress, sendAlert } from "@/lib/alerts";
import { formatDate, today } from "@/lib/dates";
import { db, hasDatabase } from "@/lib/db";
import { addProject, findOrAddClient } from "@/lib/deals";
import { checkbox, day, email, link, money, optionalDay, optionalId, optionalMoney, read, refresh, required, text } from "@/lib/forms";
import { CURRENCIES, formatMoney } from "@/lib/money";
import { PLANS, PLAN_IDS, type PlanId, splitPrice } from "@/lib/plans";
import { clientIp, withinLimit } from "@/lib/ratelimit";
import { getSettings } from "@/lib/data";
import { type OnlinePayment, settle } from "@/lib/paystack";
import { keepProspect } from "@/lib/prospects";
import { METHODS, PROJECT_STATUSES, PROJECT_STATUS_LABEL, SOURCES, STAGES, STAGE_LABEL, type Project } from "@/lib/types";

/* ---------------------------------------------------------------- sign in */

export async function signIn(_: ActionResult, data: FormData): Promise<ActionResult> {
  if (!hasDatabase()) return { error: "No database is connected yet, so nobody can sign in." };
  const address = String(data.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const ip = await clientIp();
  // A whole office can share one address, so each account there gets its own small limit under a larger shared one.
  if (!(await withinLimit(`signin:${ip}`, 40, 900)) || !(await withinLimit(`signin:${ip}:${address}`, 8, 900)))
    return { error: "Too many attempts. Please wait 15 minutes." };

  await ensureOwner();
  const sql = await db();
  const [user] = await sql`SELECT id, password_hash FROM users WHERE email = ${address} AND active AND password_hash IS NOT NULL`;
  // Checking a password either way keeps the response time the same for unknown addresses.
  const stored = user?.password_hash ?? (await hashPassword("no such account"));
  const valid = await verifyPassword(String(data.get("password") ?? ""), stored);
  if (!user || !valid) return { error: "That email and password don’t match." };

  await startSession(user.id);
  redirect("/admin");
}

/** Answers the same whether or not the account exists, so it can't be used to find out who works here. */
export async function forgotPassword(_: ActionResult, data: FormData): Promise<ActionResult> {
  if (!hasDatabase()) return { error: "No database is connected yet." };
  if (!canSendAlerts()) return { error: "Email isn’t switched on yet. Ask Leadership for a link to choose a new password." };
  const { value, error } = read(z.object({ email: z.email("That email address doesn’t look right.").max(200) }), data);
  if (error !== undefined) return { error };
  const address = value.email.toLowerCase();
  if (!(await withinLimit(`forgot:${await clientIp()}`, 20, 3600)) || !(await withinLimit(`forgot:${address}`, 5, 3600)))
    return { error: "Too many requests. Please wait an hour." };
  // Sent after the answer, so the time it takes gives nothing away either.
  after(() => sendPasswordReset(address));
  return { ok: "If that’s your sign-in email, a link is on its way. Check your spam folder too. If nothing comes, ask Leadership for a link." };
}

export async function signOut() {
  await endSession();
  redirect("/admin/login");
}

export async function changePassword(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser();
  if (!(await withinLimit(`password:${user.id}`, 8, 900))) return { error: "Too many attempts. Please wait 15 minutes." };
  const next = String(data.get("next") ?? "");
  if (next.length < 10) return { error: "Use at least 10 characters for the new password." };
  const sql = await db();
  const [row] = await sql`SELECT password_hash FROM users WHERE id = ${user.id}`;
  if (!(await verifyPassword(String(data.get("current") ?? ""), row.password_hash)))
    return { error: "The current password isn’t right." };
  await sql`UPDATE users SET password_hash = ${await hashPassword(next)} WHERE id = ${user.id}`;
  await sql`DELETE FROM sessions WHERE user_id = ${user.id}`;
  await startSession(user.id);
  return { ok: "Password changed. Other devices have been signed out." };
}

/* ------------------------------------------------------------------ leads */

const leadFields = z
  .object({
    name: required("A name"),
    business: text(200),
    email,
    phone: text(40),
    source: z.enum(SOURCES),
    package_id: optionalId,
    problem: text(4000),
    budget: text(120),
    value_minor: optionalMoney,
    next_follow_up: optionalDay,
    owner_id: optionalId,
  })
  .strip();

export async function createLead(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("leads");
  const { value, error } = read(leadFields, data);
  if (error !== undefined) return { error };
  const sql = await db();
  const [lead] = await sql`INSERT INTO leads ${sql(value)} RETURNING id`;
  await logActivity(user, `Added the lead ${value.name}`, `/admin/leads/${lead.id}`);
  refresh();
  redirect(`/admin/leads/${lead.id}`);
}

export async function updateLead(id: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  await requireUser("leads");
  const { value, error } = read(leadFields, data);
  if (error !== undefined) return { error };
  const sql = await db();
  await sql`UPDATE leads SET ${sql(value)} WHERE id = ${id}`;
  refresh();
  return { ok: "Saved." };
}

export async function setStage(id: number, data: FormData) {
  const user = await requireUser("leads");
  const stage = z.enum(STAGES).parse(data.get("value"));
  const sql = await db();
  const [before] = await sql`SELECT stage FROM leads WHERE id = ${id}`;
  if (!before || before.stage === stage) return;
  await sql.begin(async (tx) => {
    await tx`UPDATE leads SET stage = ${stage},
      next_follow_up = CASE WHEN ${stage} IN ('won', 'lost') THEN NULL ELSE next_follow_up END WHERE id = ${id}`;
    await tx`INSERT INTO lead_notes (lead_id, author_id, body) VALUES (${id}, ${user.id}, ${`Moved to ${STAGE_LABEL[stage]}.`})`;
  });
  refresh();
}

export async function addNote(id: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("leads");
  const { value, error } = read(z.object({ body: required("A note", 4000), next_follow_up: optionalDay }), data);
  if (error !== undefined) return { error };
  const sql = await db();
  await sql`INSERT INTO lead_notes (lead_id, author_id, body) VALUES (${id}, ${user.id}, ${value.body})`;
  if (value.next_follow_up) await sql`UPDATE leads SET next_follow_up = ${value.next_follow_up} WHERE id = ${id}`;
  refresh();
  return { ok: "Note added." };
}

/** Marks a lead as won, creates its client if it has none, and moves on to setting up the project. */
export async function winLead(id: number) {
  const user = await requireUser("leads");
  const sql = await db();
  const clientId = await sql.begin(async (tx) => {
    const [lead] = await tx`SELECT * FROM leads WHERE id = ${id} FOR UPDATE`;
    if (!lead) return null;
    let client: number | null = lead.client_id;
    if (!client) {
      client = await findOrAddClient(tx, { name: lead.name, business: lead.business, email: lead.email, phone: lead.phone });
      await tx`INSERT INTO lead_notes (lead_id, author_id, body) VALUES (${id}, ${user.id}, 'Won. Added to clients.')`;
    }
    await tx`UPDATE leads SET stage = 'won', client_id = ${client}, next_follow_up = NULL WHERE id = ${id}`;
    return client;
  });
  if (clientId) await logActivity(user, "Won a lead", `/admin/leads/${id}`);
  refresh();
  redirect(clientId ? `/admin/projects/new?client=${clientId}&lead=${id}` : "/admin/leads");
}

export async function deleteLead(id: number): Promise<ActionResult> {
  const user = await requireUser("leads");
  const sql = await db();
  const [gone] = await sql`DELETE FROM leads WHERE id = ${id} RETURNING name`;
  if (gone) await logActivity(user, `Deleted the lead ${gone.name}`);
  refresh();
  redirect("/admin/leads");
}

/** Saves a business from a map search as a lead. Details come from the stored search, not from the browser. */
export async function saveProspect(searchKey: string, ref: string): Promise<ActionResult> {
  const user = await requireUser("leads");
  if (!(await keepProspect(searchKey, ref, user.id))) return { error: "Search again, then save it." };
  refresh();
  return { ok: "Saved to leads." };
}

/* ---------------------------------------------------------------- clients */

const clientFields = z
  .object({ name: required("A name"), business: text(200), email, phone: text(40), notes: text(4000) })
  .strip();

export async function createClient(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("clients");
  const { value, error } = read(clientFields, data);
  if (error !== undefined) return { error };
  const sql = await db();
  const [client] = await sql`INSERT INTO clients ${sql(value)} RETURNING id`;
  await logActivity(user, `Added the client ${value.name}`, `/admin/clients/${client.id}`);
  refresh();
  redirect(`/admin/clients/${client.id}`);
}

export async function updateClient(id: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  await requireUser("clients");
  const { value, error } = read(clientFields, data);
  if (error !== undefined) return { error };
  const sql = await db();
  await sql`UPDATE clients SET ${sql(value)} WHERE id = ${id}`;
  refresh();
  return { ok: "Saved." };
}

/* --------------------------------------------------------------- projects */

const projectFields = z
  .object({
    title: required("A project name"),
    package_id: optionalId,
    price_minor: money,
    plan: z.enum(PLAN_IDS as [PlanId, ...PlanId[]]),
    deadline: optionalDay,
    summary: text(8000),
    repo_url: link,
    preview_url: link,
    live_url: link,
  })
  .strip();

export async function createProject(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("prices");
  const { value, error } = read(
    projectFields.extend({ client_id: z.coerce.number("Choose a client.").int().positive("Choose a client."), first_due: day }),
    data,
  );
  if (error !== undefined) return { error };
  const { first_due, ...project } = value;
  const sql = await db();
  const id = await sql.begin((tx) => addProject(tx, project, first_due));
  await logActivity(user, `Created the project ${project.title}`, `/admin/projects/${id}`);
  refresh();
  redirect(`/admin/projects/${id}`);
}

/** Changing the price re-splits it. An instalment can never drop below what has been paid on it. */
export async function updateProject(id: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("prices");
  const { value, error } = read(projectFields, data);
  if (error !== undefined) return { error };
  const { currency } = await getSettings();
  const sql = await db();
  const problem = await sql.begin(async (tx) => {
    const [before] = await tx<Project[]>`SELECT * FROM projects WHERE id = ${id} FOR UPDATE`;
    if (!before) return "This project no longer exists.";
    const parts = await tx<{ id: number; label: string; due_date: string | null; paid: number }[]>`
      SELECT i.id, i.label, i.due_date, coalesce((SELECT sum(amount_minor) FROM payments WHERE installment_id = i.id), 0)::bigint AS paid
      FROM installments i WHERE project_id = ${id} ORDER BY seq`;
    const amounts = splitPrice(value.price_minor, value.plan);

    if (value.plan !== before.plan) {
      if (parts.some((p) => p.paid > 0)) return "The payment plan can’t change once a payment has been recorded.";
      await tx`DELETE FROM installments WHERE project_id = ${id}`;
      for (const [i, part] of PLANS[value.plan].parts.entries()) {
        await tx`INSERT INTO installments (project_id, seq, label, percent, amount_minor, due_date)
          VALUES (${id}, ${i + 1}, ${part.label}, ${part.percent}, ${amounts[i]}, ${i === 0 ? parts[0].due_date : null})`;
      }
    } else {
      for (const [i, part] of parts.entries()) {
        if (part.paid > amounts[i])
          return `“${part.label}” would be ${formatMoney(amounts[i], currency)}, but ${formatMoney(part.paid, currency)} has already been paid on it.`;
        await tx`UPDATE installments SET amount_minor = ${amounts[i]} WHERE id = ${part.id}`;
      }
    }
    await tx`UPDATE projects SET ${tx(value)} WHERE id = ${id}`;
    return null;
  });
  if (problem) return { error: problem };
  await logActivity(user, `Changed the project ${value.title}`, `/admin/projects/${id}`);
  refresh();
  return { ok: "Saved." };
}

/** Work can only start once the first payment has arrived in full. Finishing makes the last payment due. */
export async function setProjectStatus(id: number, status: string): Promise<ActionResult> {
  const user = await requireUser("delivery");
  const next = z.enum(PROJECT_STATUSES).parse(status);
  const sql = await db();
  const problem = await sql.begin(async (tx) => {
    const [project] = await tx<Project[]>`SELECT * FROM projects WHERE id = ${id} FOR UPDATE`;
    if (!project) return "This project no longer exists.";
    if (next === "in_progress" || next === "completed") {
      const [first] = await tx`SELECT amount_minor <= coalesce((SELECT sum(amount_minor) FROM payments WHERE installment_id = i.id), 0) AS paid
        FROM installments i WHERE project_id = ${id} AND seq = 1`;
      if (!first.paid) return "Work can’t start until the first payment is in.";
    }
    await tx`UPDATE projects SET status = ${next} WHERE id = ${id}`;
    if (next === "completed")
      await tx`UPDATE installments SET due_date = ${today()} WHERE project_id = ${id} AND due_date IS NULL`;
    return null;
  });
  if (problem) return { error: problem };
  await logActivity(user, `Set a project to “${PROJECT_STATUS_LABEL[next]}”`, `/admin/projects/${id}`);
  refresh();
  return { ok: "Updated." };
}

/* --------------------------------------------------------------- payments */

export async function setDueDate(installmentId: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  await requireUser("money");
  const { value, error } = read(z.object({ due_date: optionalDay }), data);
  if (error !== undefined) return { error };
  const sql = await db();
  await sql`UPDATE installments SET due_date = ${value.due_date} WHERE id = ${installmentId}`;
  refresh();
  return { ok: value.due_date ? `Due ${formatDate(value.due_date)}.` : "Due date removed." };
}

export async function recordPayment(installmentId: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("money");
  const { value, error } = read(
    z.object({ amount_minor: money, paid_on: day, method: z.enum(METHODS), reference: text(200) }),
    data,
  );
  if (error !== undefined) return { error };
  if (value.paid_on > today()) return { error: "The payment date can’t be in the future." };
  const { currency } = await getSettings();
  const sql = await db();
  let projectId = 0;
  const problem = await sql.begin(async (tx) => {
    // Locking the project stops two payments recorded together from passing the amount owed.
    const [row] = await tx`SELECT i.amount_minor, i.project_id, p.status FROM installments i JOIN projects p ON p.id = i.project_id
      WHERE i.id = ${installmentId} FOR UPDATE OF p`;
    if (!row) return "This instalment no longer exists.";
    projectId = row.project_id;
    if (row.status === "cancelled") return "This project is cancelled. Reopen it before recording a payment.";
    const [{ paid }] = await tx`SELECT coalesce(sum(amount_minor), 0)::bigint AS paid FROM payments WHERE installment_id = ${installmentId}`;
    const left = row.amount_minor - paid;
    if (value.amount_minor > left)
      return left > 0 ? `Only ${formatMoney(left, currency)} is left on this payment.` : "This payment is already complete.";
    await tx`INSERT INTO payments ${tx({ installment_id: installmentId, ...value })}`;
    return null;
  });
  if (problem) return { error: problem };
  await logActivity(user, `Recorded a payment of ${formatMoney(value.amount_minor, currency)}`, `/admin/projects/${projectId}`);
  refresh();
  return { ok: "Payment recorded." };
}

export async function removePayment(id: number): Promise<ActionResult> {
  const user = await requireUser("money");
  const sql = await db();
  const [gone] = await sql`DELETE FROM payments y USING installments i WHERE y.id = ${id} AND i.id = y.installment_id
    RETURNING y.amount_minor, i.project_id`;
  if (gone) {
    const { currency } = await getSettings();
    await logActivity(user, `Removed a payment of ${formatMoney(gone.amount_minor, currency)}`, `/admin/projects/${gone.project_id}`);
  }
  refresh();
  return { ok: "Payment removed." };
}

/** For when a client says they paid online and the project doesn't show it. */
export async function checkOnlinePayment(id: number): Promise<ActionResult> {
  await requireUser("money");
  const sql = await db();
  const [row] = await sql`SELECT reference FROM online_payments WHERE id = ${id}`;
  if (!row) return { error: "This payment no longer exists." };
  let result: OnlinePayment | undefined;
  try {
    result = await settle(row.reference);
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Paystack couldn’t be reached." };
  }
  refresh();
  if (result?.status === "pending") return { ok: "Not paid yet." };
  return { ok: result?.status === "failed" ? "Paystack says it failed." : "It has been paid." };
}

export async function sortExtraPayment(id: number): Promise<ActionResult> {
  const user = await requireUser("money");
  const sql = await db();
  const [row] = await sql<OnlinePayment[]>`UPDATE online_payments SET status = 'sorted' WHERE id = ${id} AND status = 'extra' RETURNING *`;
  if (row) await logActivity(user, `Dealt with an online payment of ${formatMoney(row.amount_minor, row.currency)} that matched nothing owed`, `/admin/projects/${row.project_id}`);
  refresh();
  return { ok: "Done." };
}

/* --------------------------------------------------- packages and settings */

const packageFields = z
  .object({
    name: required("A package name", 60),
    tagline: text(240),
    price_minor: optionalMoney,
    price_from: checkbox,
    features: text(2000),
    delivery: text(80),
    published: checkbox,
    is_placeholder: checkbox,
    sort: z.coerce.number("Position must be a number.").int().min(0).max(999),
  })
  .strip();

export async function savePackage(id: number | null, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("company");
  const { value, error } = read(packageFields, data);
  if (error !== undefined) return { error };
  const sql = await db();
  if (id) await sql`UPDATE packages SET ${sql(value)} WHERE id = ${id}`;
  else await sql`INSERT INTO packages ${sql(value)}`;
  await logActivity(user, `Saved the package ${value.name}`, "/admin/packages");
  refresh();
  return { ok: id ? "Saved. The website is up to date." : "Package added." };
}

/** Saves one group of extras. Each price arrives as three fields named after its code. */
export async function savePrices(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("company");
  const row = z.object({ name: required("A name", 80), detail: text(240), price: money });
  const rows: (z.output<typeof row> & { code: string })[] = [];
  for (const key of data.keys()) {
    const [code, field] = key.split(".");
    if (field !== "name") continue;
    const parsed = row.safeParse({ name: data.get(key), detail: data.get(`${code}.detail`), price: data.get(`${code}.price`) });
    if (!parsed.success) return { error: `${data.get(key) || "A line with no name"}: ${parsed.error.issues[0].message}` };
    rows.push({ code, ...parsed.data });
  }
  const sql = await db();
  await sql.begin(async (tx) => {
    for (const r of rows) await tx`UPDATE price_items SET name = ${r.name}, detail = ${r.detail}, price_minor = ${r.price} WHERE code = ${r.code}`;
  });
  await logActivity(user, "Changed the prices of extras", "/admin/packages");
  refresh();
  return { ok: "Saved. The website is up to date." };
}

export async function deletePackage(id: number): Promise<ActionResult> {
  const user = await requireUser("company");
  const sql = await db();
  const [gone] = await sql`DELETE FROM packages WHERE id = ${id} RETURNING name`;
  if (gone) await logActivity(user, `Deleted the package ${gone.name}`);
  refresh();
  return { ok: "Package deleted." };
}

export async function saveSettings(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("company");
  const { value, error } = read(
    z.object({ company_name: required("A company name", 120), email, phone: text(40), whatsapp: text(40), currency: z.enum(CURRENCIES), bank_details: text(600), usd_rate: z.union([z.literal(""), z.string().trim().regex(/^\d{1,6}(\.\d{1,2})?$/, "Enter the dollar rate as a number, such as 1400.")]).default("") }),
    data,
  );
  if (error !== undefined) return { error };
  const sql = await db();
  const { currency } = await getSettings();
  if (value.currency !== currency) {
    const [{ n }] = await sql`SELECT count(*) AS n FROM projects`;
    if (n > 0) return { error: "The currency can’t change once there are projects, because their prices would be wrong." };
  }
  for (const [key, setting] of Object.entries(value)) {
    await sql`INSERT INTO settings (key, value) VALUES (${key}, ${setting}) ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
  }
  await logActivity(user, "Changed the company settings", "/admin/settings");
  refresh();
  return { ok: "Saved." };
}

/** Saves where alerts go and sends one there, so a mistake shows now and not when a client writes. */
export async function saveAlerts(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("company");
  const { value, error } = read(z.object({ alert_email: z.email("That email address doesn’t look right.").max(200) }), data);
  if (error !== undefined) return { error };
  if (!(await withinLimit("alert-test", 10, 3600))) return { error: "That’s a lot of test emails. Please try again in an hour." };
  await saveAlertAddress(value.alert_email);
  await logActivity(user, "Changed where email alerts go", "/admin/settings");
  const problem = await sendAlert({
    subject: "Your email alerts work",
    path: "/admin/leads",
    button: "Open leads",
    rows: [],
    words: "You’ll get an email like this when someone sends an enquiry, an application or a message through the website.",
  });
  refresh();
  return problem ? { error: `Address saved, but the test email didn’t go out. ${problem}` } : { ok: `Saved. A test email is on its way to ${value.alert_email}.` };
}
