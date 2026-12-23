"use server";

import { after } from "next/server";
import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
import { sendAlert } from "@/lib/alerts";
import { TOPIC_IDS, TOPICS } from "@/lib/content-kinds";
import { db, hasDatabase } from "@/lib/db";
import { clientIp, withinLimit } from "@/lib/ratelimit";

const enquiry = z
  .object({
    name: z.string().trim().min(2, "Please tell us your name.").max(120),
    business: z.string().trim().max(160),
    email: z.union([z.literal(""), z.email("That email address doesn’t look right.").max(200)]),
    phone: z.string().trim().max(40),
    package_id: z.string().regex(/^\d{0,9}$/),
    problem: z.string().trim().min(10, "Tell us a little more about the problem.").max(4000),
  })
  .refine((v) => v.email || v.phone, "Leave an email or phone number so we can reply.");

export async function sendEnquiry(_: ActionResult, data: FormData): Promise<ActionResult> {
  // People never see this field. Only bots fill it in.
  if (data.get("website")) return { ok: "Thank you. We’ve got it and we’ll be in touch." };

  const parsed = enquiry.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!hasDatabase()) return { error: "This form isn’t switched on yet. Please try again soon." };

  if (!(await withinLimit(`enquiry:${await clientIp()}`, 5, 3600)))
    return { error: "You’ve sent several messages already. Please try again in an hour." };

  const v = parsed.data;
  const sql = await db();
  const [lead] = await sql`INSERT INTO leads (name, business, email, phone, source, package_id, problem)
    VALUES (${v.name}, ${v.business}, ${v.email}, ${v.phone}, 'Website',
      (SELECT id FROM packages WHERE id = ${Number(v.package_id) || 0} AND published), ${v.problem})
    RETURNING id, (SELECT name FROM packages WHERE id = package_id) AS package`;
  after(() =>
    sendAlert({
      subject: `New enquiry from ${v.name}`,
      path: `/admin/leads/${lead.id}`,
      button: "Open the lead",
      rows: [
        ["Business", v.business],
        ["Email", v.email],
        ["Phone", v.phone],
        ["Package", lead.package ?? ""],
      ],
      words: v.problem,
      replyTo: v.email,
    }),
  );
  return { ok: "Thank you. We’ve got it and we’ll be in touch." };
}

const message = z
  .object({
    topic: z.enum(TOPIC_IDS),
    name: z.string().trim().min(2, "Please tell us your name.").max(120),
    email: z.union([z.literal(""), z.email("That email address doesn’t look right.").max(200)]),
    phone: z.string().trim().max(40),
    body: z.string().trim().min(10, "Please write a little more.").max(4000),
  })
  .refine((v) => v.email || v.phone, "Leave an email or phone number so we can reply.");

export async function sendMessage(_: ActionResult, data: FormData): Promise<ActionResult> {
  const thanks = { ok: "Thank you. We’ve got your message." };
  if (data.get("website")) return thanks;

  const parsed = message.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!hasDatabase()) return { error: "This form isn’t switched on yet. Please try again soon." };
  if (!(await withinLimit(`message:${await clientIp()}`, 5, 3600)))
    return { error: "You’ve sent several messages already. Please try again in an hour." };

  const v = parsed.data;
  const sql = await db();
  await sql`INSERT INTO messages (topic, name, email, phone, body) VALUES (${v.topic}, ${v.name}, ${v.email}, ${v.phone}, ${v.body})`;
  after(() =>
    sendAlert({
      subject: `New message from ${v.name}`,
      path: "/admin/messages",
      button: "Open messages",
      rows: [
        ["About", TOPICS[v.topic]],
        ["Email", v.email],
        ["Phone", v.phone],
      ],
      words: v.body,
      replyTo: v.email,
    }),
  );
  return thanks;
}

export async function joinList(_: ActionResult, data: FormData): Promise<ActionResult> {
  // The same answer for an address already on the list, so nobody can check who is on it.
  const thanks = { ok: "You’re on the list." };
  if (data.get("website")) return thanks;

  const email = z.email().max(200).safeParse(String(data.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { error: "That email address doesn’t look right." };
  if (!hasDatabase()) return { error: "This form isn’t switched on yet. Please try again soon." };
  if (!(await withinLimit(`join:${await clientIp()}`, 5, 3600))) return { error: "Please try again in an hour." };

  const sql = await db();
  await sql`INSERT INTO subscribers (email) VALUES (${email.data}) ON CONFLICT DO NOTHING`;
  return thanks;
}
