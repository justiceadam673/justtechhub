"use server";

import { redirect } from "next/navigation";
import type { TransactionSql } from "postgres";
import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
import { logActivity } from "@/lib/activity";
import { requireUser } from "@/lib/auth";
import { getLead, getSettings } from "@/lib/data";
import { addDays, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { link, read, refresh, required, text } from "@/lib/forms";
import { keepGig, keepPastedGig } from "@/lib/gig-data";
import { salesMailbox, sendFromGmail } from "@/lib/gmail";
import { getSalesSettings, getWritten, hasStopped, saveSalesSettings } from "@/lib/outreach-data";
import { keepProspect } from "@/lib/prospects";
import { withinLimit } from "@/lib/ratelimit";
import { type Channel, CHANNELS, contactKeys, DAILY_EMAILS, DEFAULT_TEMPLATES, keepStopLine, offerLine, senderName, unknownBlank } from "@/lib/sales-message";
import type { Lead } from "@/lib/types";

const FOLLOW_UP_DAYS = 3;

const targetShape = z.union([
  z.object({ lead: z.number().int().positive() }),
  z.object({ gig: z.string().max(200) }),
  z.object({ search: z.string().max(500), ref: z.string().max(200) }),
]);
export type OutreachTarget = z.infer<typeof targetShape>;

/** The lead a message is for, saved first if it comes from a search. */
async function leadFor(target: OutreachTarget, userId: number): Promise<{ lead: Lead; error?: never } | { error: string; lead?: never }> {
  const to = targetShape.parse(target);
  const id = "lead" in to ? to.lead : "gig" in to ? await keepGig(to.gig, userId) : await keepProspect(to.search, to.ref, userId);
  const lead = id ? await getLead(id) : undefined;
  if (!lead) return { error: "This couldn’t be saved as a lead. Search again, then save it." };
  if (await hasStopped(lead)) return { error: "They asked us to stop. Please don’t send it." };
  return { lead };
}

/** What this business has been promised, for its history. An answer to someone's own post carries no discount. */
async function promisedTo(lead: Lead) {
  if (lead.gig_title !== null) return null;
  const { offer } = await getSalesSettings();
  const line = offerLine(offer, today(), (await getWritten([lead.id])).get(lead.id)?.first);
  return line && `The offer: ${line}`;
}

async function keepInHistory(tx: TransactionSql, leadId: number, userId: number, what: string) {
  await tx`INSERT INTO lead_notes (lead_id, author_id, body) VALUES (${leadId}, ${userId}, ${what})`;
  await tx`UPDATE leads SET stage = CASE WHEN stage = 'new' THEN 'contacted' ELSE stage END,
    next_follow_up = coalesce(next_follow_up, ${addDays(today(), FOLLOW_UP_DAYS)}::date) WHERE id = ${leadId} AND stage NOT IN ('won', 'lost')`;
}

/** Notes that a message was opened, ready to send. Whether it was then sent only the person knows. */
export async function noteOutreach(target: OutreachTarget, channel: Channel): Promise<ActionResult> {
  const user = await requireUser("leads");
  const by = z.enum(Object.keys(CHANNELS) as [Channel, ...Channel[]]).parse(channel);
  const { lead, error } = await leadFor(target, user.id);
  if (error !== undefined) return { error };

  const promised = await promisedTo(lead);
  const sql = await db();
  await sql.begin(async (tx) => {
    // Pressing again, or on the other email button, isn't a second message.
    const [recent] = await tx`SELECT 1 FROM outreach WHERE lead_id = ${lead.id} AND channel = ${by} AND opened_at > now() - interval '1 hour'`;
    if (recent) return;
    await tx`INSERT INTO outreach (lead_id, channel, user_id) VALUES (${lead.id}, ${by}, ${user.id})`;
    await keepInHistory(tx, lead.id, user.id, [`Opened the sales message in ${CHANNELS[by]}.`, promised].filter(Boolean).join(" "));
  });
  refresh();
  return { ok: "Saved in Leads, with a follow-up in 3 days." };
}

const emailShape = z.object({
  to: z.email("This email address doesn’t look right.").max(200),
  subject: z.string().trim().min(1, "The email needs a subject.").max(200),
  text: z.string().trim().min(1, "The email is empty.").max(8000, "This email is too long."),
});

/** Sends one email to one business, because someone read it and pressed Send. There is no way to send to many at once, on purpose. */
export async function sendSalesEmail(target: OutreachTarget, email: z.input<typeof emailShape>): Promise<ActionResult> {
  const user = await requireUser("leads");
  const parsed = emailShape.safeParse(email);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { to, subject, text } = parsed.data;
  const { lead, error } = await leadFor(target, user.id);
  if (error !== undefined) return { error };
  if (lead.email.trim().toLowerCase() !== to.toLowerCase()) return { error: `This lead’s email address is now ${lead.email || "empty"}. Open the lead and write from there.` };

  const promised = await promisedTo(lead);
  const { company_name } = await getSettings();
  const sql = await db();
  // The place is taken before sending, so that two presses, or two people, can't send twice or pass the limit.
  const claim = await sql.begin(async (tx): Promise<{ id: number; error?: never } | { error: string; id?: never }> => {
    await tx`SELECT pg_advisory_xact_lock(74726802)`;
    const [{ today: all, them }] = await tx`SELECT count(*) AS today, count(*) FILTER (WHERE lead_id = ${lead.id}) AS them FROM outreach
      WHERE sent AND (opened_at AT TIME ZONE 'Africa/Lagos')::date = ${today()}`;
    if (them > 0) return { error: "They’ve already been emailed today." };
    if (all >= DAILY_EMAILS) return { error: `${DAILY_EMAILS} emails have gone out today, which is the limit here. It keeps your Gmail account from being closed. Carry on tomorrow.` };
    const [row] = await tx`INSERT INTO outreach (lead_id, channel, user_id, sent) VALUES (${lead.id}, 'email', ${user.id}, true) RETURNING id`;
    return { id: row.id };
  });
  if (claim.error !== undefined) return { error: claim.error };

  // Someone who posted work asked for replies, so only a sales message needs the way to stop.
  const isSales = lead.gig_title === null;
  const failed = await sendFromGmail({ to, from: senderName(user.name, company_name), subject, text: isSales ? keepStopLine(text) : text, canStop: isSales });
  if (failed && !failed.maybeSent) {
    await sql`DELETE FROM outreach WHERE id = ${claim.id}`;
    refresh();
    return { error: failed.problem };
  }
  await sql.begin((tx) =>
    keepInHistory(tx, lead.id, user.id, [failed ? `Tried to email “${subject}”. ${failed.problem}` : `Emailed “${subject}” to ${to}.`, promised].filter(Boolean).join(" ")),
  );
  refresh();
  return failed ? { error: failed.problem } : { ok: "Sent. It’s in Leads, with a follow-up in 3 days." };
}

/** Sends the sample to the connected account itself. */
export async function testSalesEmail(): Promise<ActionResult> {
  const user = await requireUser("company");
  const address = salesMailbox();
  if (!address) return { error: "No Gmail account is connected yet." };
  if (!(await withinLimit("sales-mail-test", 5, 3600))) return { error: "That’s a lot of tests. Please try again in an hour." };
  const { company_name } = await getSettings();
  const failed = await sendFromGmail({
    to: address,
    from: senderName(user.name, company_name),
    subject: "Your sales emails work",
    text: "This came from your workspace. You can now send emails straight from Find clients, and replies arrive in this inbox.",
  });
  return failed ? { error: failed.problem } : { ok: `Sent. Look in the inbox of ${address}.` };
}

/** Saves posted work as a lead. Details come from the stored post, not from the browser. */
export async function saveGig(ref: string): Promise<ActionResult> {
  const user = await requireUser("leads");
  if (!(await keepGig(z.string().max(200).parse(ref), user.id))) return { error: "This post is no longer listed. Search again." };
  refresh();
  return { ok: "Saved to leads." };
}

const pastedFields = z.object({ text: required("The post", 3500), who: text(200), contact: text(200), link }).strip();

/** Work someone saw elsewhere, such as in a Facebook group. The lead opens with the message ready. */
export async function savePastedGig(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("leads");
  const { value, error } = read(pastedFields, data);
  if (error !== undefined) return { error };
  const id = await keepPastedGig(value, user.id);
  if (!id) return { error: "The post shows no email or phone number. Type one under “Their email or number”." };
  refresh();
  redirect(`/admin/leads/${id}`);
}

export async function stopOutreach(id: number): Promise<ActionResult> {
  const user = await requireUser("leads");
  const lead = await getLead(id);
  if (!lead) return { error: "This lead no longer exists." };
  const sql = await db();
  await sql.begin(async (tx) => {
    for (const contact of contactKeys(lead)) await tx`INSERT INTO outreach_stops (contact) VALUES (${contact}) ON CONFLICT DO NOTHING`;
    await tx`UPDATE leads SET stage = 'lost', next_follow_up = NULL WHERE id = ${id}`;
    await tx`INSERT INTO lead_notes (lead_id, author_id, body) VALUES (${id}, ${user.id}, 'They asked us to stop writing. Moved to Lost.')`;
  });
  refresh();
  return { ok: "Noted. They won’t be offered for messages again." };
}

/** For a mistake, or when they get in touch themselves. */
export async function allowOutreach(id: number): Promise<ActionResult> {
  const user = await requireUser("leads");
  const lead = await getLead(id);
  if (!lead) return { error: "This lead no longer exists." };
  const sql = await db();
  await sql`DELETE FROM outreach_stops WHERE contact = ANY(${contactKeys(lead)})`;
  await sql`INSERT INTO lead_notes (lead_id, author_id, body) VALUES (${id}, ${user.id}, 'Messages allowed again.')`;
  refresh();
  return { ok: "They can be written to again." };
}

const template = (label: string, max: number) =>
  required(label, max).superRefine((value, ctx) => {
    const wrong = unknownBlank(value);
    if (wrong !== undefined) ctx.addIssue({ code: "custom", message: `{${wrong}} isn’t one of the words that get filled in. Check the list.` });
  });

const salesFields = z
  .object({
    percent: z.union([
      z.literal("").transform(() => 0),
      z.coerce.number("Enter the discount as a number, such as 15.").int("Use a whole number.").min(0).max(90, "The discount can be 90% at most."),
    ]),
    days: z.coerce.number("Enter the days to reply as a number, such as 7.").int("Use whole days.").min(1, "Give them at least 1 day to reply.").max(365),
    whatsapp: template("The WhatsApp message", 1500),
    subject: template("A subject", 150),
    email: template("The email", 5000),
  })
  .strip();

export async function saveSalesMessage(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("company");
  const { value, error } = read(salesFields, data);
  if (error !== undefined) return { error };
  const { percent, days, ...templates } = value;
  const { resets } = await getSalesSettings();
  await saveSalesSettings({ templates, offer: { percent, days }, resets });
  await logActivity(user, "Changed the sales message", "/admin/find/message");
  refresh();
  return { ok: "Saved. New messages use it from now on." };
}

export async function resetSalesMessage(): Promise<ActionResult> {
  const user = await requireUser("company");
  const { offer, resets } = await getSalesSettings();
  await saveSalesSettings({ templates: DEFAULT_TEMPLATES, offer, resets: resets + 1 });
  await logActivity(user, "Put back the first sales message", "/admin/find/message");
  refresh();
  return { ok: "The first wording is back." };
}
