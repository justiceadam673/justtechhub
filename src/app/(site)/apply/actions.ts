"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
import { agreementPath, insertAgreement } from "@/lib/agreement-data";
import { DRAWING, isFixedPrice, packageScope } from "@/lib/agreements";
import { getPackages, getSettings } from "@/lib/data";
import { today } from "@/lib/dates";
import { db, hasDatabase } from "@/lib/db";
import { email, optionalDay, optionalId, read, refresh, required, text } from "@/lib/forms";
import { PLAN_IDS, type PlanId } from "@/lib/plans";
import { clientIp, withinLimit } from "@/lib/ratelimit";

const application = z
  .object({
    package_id: optionalId,
    problem: z.string().trim().min(10, "Tell us a little more about the project.").max(4000),
    wanted_by: optionalDay,
    plan: z.enum(PLAN_IDS as [PlanId, ...PlanId[]], "Choose how you’d like to pay."),
    name: required("Your name", 120),
    business: text(160),
    email,
    phone: text(40),
  })
  .strip()
  .refine((v) => v.email || v.phone, "Leave an email or phone number so we can reach you.")
  .refine((v) => !v.wanted_by || v.wanted_by >= today(), "Choose a date that hasn’t passed.");

const RECEIVED = "/apply/received";

/** Saves the application as a lead. A package with one fixed price goes straight on to its agreement. */
export async function apply(_: ActionResult, data: FormData): Promise<ActionResult> {
  // People never see this field. Only bots fill it in.
  if (data.get("website")) redirect(RECEIVED);
  const { value, error } = read(application, data);
  if (error !== undefined) return { error };
  if (!hasDatabase()) return { error: "Applications aren’t switched on yet. Please try again soon." };
  if (!(await withinLimit(`apply:${await clientIp()}`, 5, 3600)))
    return { error: "You’ve applied several times already. Please try again in an hour." };

  const [packages, settings] = await Promise.all([getPackages(true), getSettings()]);
  const chosen = packages.find((p) => p.id === value.package_id);
  if (value.package_id && !chosen) return { error: "That package has just changed. Reload the page and choose again." };

  const sql = await db();
  const [lead] = await sql<{ id: number }[]>`
    INSERT INTO leads ${sql({ ...value, source: "Website", value_minor: chosen?.price_minor ?? null })} RETURNING id`;
  refresh();
  if (!chosen || !isFixedPrice(chosen) || !settings.agreement_terms) redirect(RECEIVED);

  const { token } = await insertAgreement(sql, {
    lead_id: lead.id,
    package_id: chosen.id,
    title: chosen.name,
    scope: packageScope(chosen) || chosen.name,
    price_minor: chosen.price_minor,
    currency: settings.currency,
    plan: value.plan,
    delivery: chosen.delivery,
    terms: settings.agreement_terms,
    company_name: settings.company_name,
    client_name: value.name,
    client_business: value.business,
    client_email: value.email,
    client_phone: value.phone,
  });
  redirect(agreementPath(token));
}

const signature = z
  .object({
    signature_name: z.string().trim().min(3, "Type your full name to sign.").max(120),
    client_address: required("Your address", 300),
    signature_drawing: z.string().max(12000, "That drawing is too detailed. Clear it and try again.").regex(DRAWING, "Clear the drawing and try again."),
    agree: z.literal("on", "Tick the box to say you agree."),
  })
  .strip();

export async function sign(token: string, _: ActionResult, data: FormData): Promise<ActionResult> {
  const { value, error } = read(signature, data);
  if (error !== undefined) return { error };
  if (!hasDatabase()) return { error: "Signing isn’t switched on yet." };
  const ip = await clientIp();
  if (!(await withinLimit(`sign:${ip}`, 20, 3600))) return { error: "Too many attempts. Please try again in an hour." };

  const device = ((await headers()).get("user-agent") ?? "").slice(0, 400);
  const sql = await db();
  const signed = await sql.begin(async (tx) => {
    const [row] = await tx`
      UPDATE agreements SET status = 'signed', signed_at = now(), signed_ip = ${ip}, signed_device = ${device},
        signature_name = ${value.signature_name}, signature_drawing = ${value.signature_drawing}, client_address = ${value.client_address}
      WHERE token = ${token} AND status = 'sent' RETURNING lead_id`;
    if (row?.lead_id) await tx`INSERT INTO lead_notes (lead_id, body) VALUES (${row.lead_id}, 'Signed the agreement.')`;
    return Boolean(row);
  });
  refresh();
  return signed ? { ok: "Signed. Thank you." } : { error: "This agreement can’t be signed any more. Reload the page to see why." };
}
