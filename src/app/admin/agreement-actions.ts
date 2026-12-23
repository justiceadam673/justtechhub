"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
import { logActivity } from "@/lib/activity";
import { insertAgreement } from "@/lib/agreement-data";
import type { Agreement } from "@/lib/agreements";
import { requireUser } from "@/lib/auth";
import { getLead, getPackages, getSettings } from "@/lib/data";
import { today } from "@/lib/dates";
import { db } from "@/lib/db";
import { addProject, findOrAddClient } from "@/lib/deals";
import { money, optionalId, optionalMoney, read, refresh, required, text } from "@/lib/forms";
import { PLAN_IDS, type PlanId } from "@/lib/plans";

const agreementFields = z
  .object({
    title: required("A name for the project"),
    package_id: optionalId,
    scope: required("What you will build", 8000),
    full_minor: money,
    discount_minor: optionalMoney,
    plan: z.enum(PLAN_IDS as [PlanId, ...PlanId[]]),
    delivery: text(120),
  })
  .strip();

export async function createAgreement(leadId: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("prices");
  const { value: fields, error } = read(agreementFields, data);
  if (error !== undefined) return { error };
  const { full_minor, ...value } = { ...fields, discount_minor: fields.discount_minor ?? 0 };
  const price_minor = full_minor - value.discount_minor;
  if (price_minor <= 0) return { error: "The discount has to be smaller than the price." };
  const [lead, settings, packages] = await Promise.all([getLead(leadId), getSettings(), getPackages()]);
  if (!lead) return { error: "This lead no longer exists." };
  if (!settings.agreement_terms) return { error: "Leadership has to read and save the agreement terms first." };
  if (value.package_id && !packages.some((p) => p.id === value.package_id)) return { error: "That package no longer exists." };

  const sql = await db();
  const { id } = await insertAgreement(sql, {
    ...value,
    price_minor,
    lead_id: lead.id,
    currency: settings.currency,
    terms: settings.agreement_terms,
    company_name: settings.company_name,
    client_name: lead.name,
    client_business: lead.business,
    client_email: lead.email,
    client_phone: lead.phone,
  });
  await sql`UPDATE leads SET stage = 'proposal', value_minor = ${price_minor} WHERE id = ${lead.id} AND stage IN ('new', 'contacted', 'proposal')`;
  await logActivity(user, `Prepared an agreement for ${lead.name}`, `/admin/agreements/${id}`);
  refresh();
  redirect(`/admin/agreements/${id}`);
}

/** The company's own signature. It turns the agreement into a client and a project with its payments. */
export async function acceptAgreement(id: number): Promise<ActionResult> {
  const user = await requireUser("prices");
  if (user.name === user.email) return { error: "Add your name under your account first, because it goes on the agreement." };
  const sql = await db();
  const done = await sql.begin(async (tx) => {
    const [a] = await tx<Agreement[]>`SELECT * FROM agreements WHERE id = ${id} FOR UPDATE`;
    if (a?.status !== "signed") return null;
    const [lead] = a.lead_id ? await tx`SELECT client_id FROM leads WHERE id = ${a.lead_id} FOR UPDATE` : [];
    const client =
      lead?.client_id ??
      (await findOrAddClient(tx, { name: a.client_name, business: a.client_business, email: a.client_email, phone: a.client_phone }));
    const project = await addProject(
      tx,
      { client_id: client, package_id: a.package_id, title: a.title, summary: a.scope, price_minor: a.price_minor, plan: a.plan },
      today(),
    );
    await tx`UPDATE agreements SET status = 'accepted', accepted_by = ${user.id}, accepted_name = ${user.name}, accepted_at = now(), project_id = ${project} WHERE id = ${id}`;
    if (a.lead_id) {
      await tx`UPDATE leads SET stage = 'won', client_id = ${client}, next_follow_up = NULL WHERE id = ${a.lead_id}`;
      await tx`INSERT INTO lead_notes (lead_id, author_id, body) VALUES (${a.lead_id}, ${user.id}, 'Agreement accepted. The project is set up.')`;
    }
    return a.client_name;
  });
  if (!done) return { error: "Only a signed agreement can be accepted. Reload the page to see where it stands." };
  await logActivity(user, `Accepted the agreement with ${done}`, `/admin/agreements/${id}`);
  refresh();
  return { ok: "Accepted. The project is set up." };
}

export async function withdrawAgreement(id: number): Promise<ActionResult> {
  const user = await requireUser("prices");
  const sql = await db();
  const [row] = await sql`UPDATE agreements SET status = 'withdrawn' WHERE id = ${id} AND status IN ('sent', 'signed') RETURNING client_name`;
  if (!row) return { error: "This agreement can’t be withdrawn any more." };
  await logActivity(user, `Withdrew the agreement with ${row.client_name}`, `/admin/agreements/${id}`);
  refresh();
  return { ok: "Withdrawn." };
}

export async function saveTerms(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("company");
  const { value, error } = read(z.object({ terms: required("The terms", 20000) }), data);
  if (error !== undefined) return { error };
  const sql = await db();
  await sql`INSERT INTO settings (key, value) VALUES ('agreement_terms', ${value.terms}) ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
  await logActivity(user, "Saved the agreement terms", "/admin/agreements/terms");
  refresh();
  return { ok: "Saved. New agreements use these terms." };
}
