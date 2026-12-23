"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
import { sendAlert } from "@/lib/alerts";
import { DRAWING } from "@/lib/agreements";
import { planPath } from "@/lib/application-data";
import { getPackages, getPrices, getSettings } from "@/lib/data";
import { formatDate, today } from "@/lib/dates";
import { db, hasDatabase } from "@/lib/db";
import { email, read, refresh, required, text } from "@/lib/forms";
import { formatMoney, parseMoney } from "@/lib/money";
import { PLAN_IDS, PLANS, type PlanId } from "@/lib/plans";
import {
  BUYERS,
  CARE,
  CHANNELS,
  COSTS,
  FEATURES,
  FEELS,
  HELPERS,
  INCOME_IDS,
  type IncomeId,
  REASONS,
} from "@/lib/project-form";
import { buildQuote, DISCOUNT_FROM_MINOR, pickPackage } from "@/lib/quote";
import { clientIp, withinLimit } from "@/lib/ratelimit";

/** Any of the answers on offer. Ones we no longer offer are dropped, so an old saved form still sends. */
const some = (offered: readonly string[]) =>
  z
    .array(z.string())
    .max(60)
    .transform((list) => offered.filter((o) => list.includes(o)));
const need = z.enum(["have", "make"]).optional();
const amount = z.number().int().min(1).max(20);

const answers = z.object({
  package: z.number().int().positive().nullable(),
  business: required("The name of your business", 160),
  offer: text(200),
  reasons: some(REASONS),
  buyers: some(BUYERS),
  buyers_other: text(120),
  channels: some(CHANNELS),
  income: some(INCOME_IDS).transform((list) => list as IncomeId[]),
  costs: some(COSTS),
  helpers: some(HELPERS),
  features: some(FEATURES.map((f) => f.id)),
  counts: z.record(z.string().max(20), amount),
  needs: z.object({ logo: need, brand: need, words: need, photos: need, domain: need, move: need }),
  word_pages: amount,
  feels: some(FEELS),
  like: text(300),
  care: z.enum(["", ...CARE]),
  rush: z.boolean(),
  wanted_by: z.union([z.literal(""), z.iso.date("Enter a valid date.")]).refine((d) => !d || d >= today(), "Choose a date that hasn’t passed."),
  plan: z.enum(PLAN_IDS as [PlanId, ...PlanId[]], "Choose how you’d like to pay."),
  discount: z.boolean(),
  discount_price: text(20),
  discount_reason: text(600),
  goal: text(1000),
  avoid: text(600),
});

const contact = z
  .object({ name: required("Your name", 120), email, phone: text(40) })
  .strip()
  .refine((v) => v.email || v.phone, "Leave an email or phone number so we can reach you.");

const parseJson = (value: FormDataEntryValue | null): unknown => {
  try {
    return JSON.parse(String(value));
  } catch {
    return null;
  }
};

/** Saves the form as a lead with its estimate, then opens the client's private plan. Prices always come from the database, never the browser. */
export async function apply(_: ActionResult, data: FormData): Promise<ActionResult> {
  // People never see this field. Only bots fill it in.
  if (data.get("website")) redirect("/");
  const form = answers.safeParse(parseJson(data.get("answers")));
  if (!form.success) return { error: form.error.issues[0].message };
  const a = form.data;
  const { value: person, error } = read(contact, data);
  if (error !== undefined) return { error };
  if (!hasDatabase()) return { error: "This form isn’t switched on yet. Please try again soon." };
  if (!(await withinLimit(`apply:${await clientIp()}`, 5, 3600)))
    return { error: "You’ve sent this form several times already. Please try again in an hour." };

  const [packages, prices, settings] = await Promise.all([getPackages(true), getPrices(), getSettings()]);
  if (a.package && !packages.some((p) => p.id === a.package)) return { error: "That package has just changed. Go back to the first step and choose again." };

  const quote = buildQuote(a, packages, prices);
  let discount_minor: number | null = null;
  if (a.discount && quote.total_minor > DISCOUNT_FROM_MINOR) {
    const wish = parseMoney(a.discount_price);
    if (!wish || wish >= quote.total_minor) return { error: "For a discount, enter a price you could pay that is lower than your estimate." };
    discount_minor = quote.total_minor - wish;
  }

  const token = randomBytes(24).toString("base64url");
  const problem = [a.offer, a.goal].filter(Boolean).join("\n\n");
  const sql = await db();
  const leadId = await sql.begin(async (tx) => {
    const [lead] = await tx<{ id: number }[]>`
      INSERT INTO leads ${tx({
        ...person,
        business: a.business,
        problem: problem || `A project for ${a.business}`,
        package_id: pickPackage(a, packages).item?.id ?? null,
        plan: a.plan,
        wanted_by: a.wanted_by || null,
        value_minor: quote.total_minor || null,
        source: "Website",
      })} RETURNING id`;
    await tx`INSERT INTO applications (lead_id, token, answers, quote, currency, discount_minor)
      VALUES (${lead.id}, ${token}, ${tx.json(a)}, ${tx.json({ ...quote })}, ${settings.currency}, ${discount_minor})`;
    return lead.id;
  });
  const money = (minor: number) => formatMoney(minor, settings.currency);
  after(() =>
    sendAlert({
      subject: `New application from ${a.business}`,
      path: `/admin/leads/${leadId}`,
      button: "Open the application",
      rows: [
        ["Name", person.name],
        ["Email", person.email],
        ["Phone", person.phone],
        ["Package", quote.guessed ? `${quote.package_name} (our guess, they asked us to choose)` : quote.package_name],
        ["Estimate", `${quote.from ? "from " : ""}${money(quote.total_minor)}`],
        ["Discount", discount_minor ? `They could pay ${money(quote.total_minor - discount_minor)}` : ""],
        ["Paying", PLANS[a.plan].name],
        ["Needed by", a.wanted_by && formatDate(a.wanted_by)],
      ],
      words: problem,
      replyTo: person.email,
    }),
  );
  refresh();
  redirect(planPath(token));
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
