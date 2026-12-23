"use server";

import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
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
  await sql`INSERT INTO leads (name, business, email, phone, source, package_id, problem)
    VALUES (${v.name}, ${v.business}, ${v.email}, ${v.phone}, 'Website',
      (SELECT id FROM packages WHERE id = ${Number(v.package_id) || 0} AND published), ${v.problem})`;
  return { ok: "Thank you. We’ve got it and we’ll be in touch." };
}
