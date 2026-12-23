"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
import { requireUser } from "@/lib/auth";
import { KIND_IDS, KINDS, type Kind, slugify } from "@/lib/content-kinds";
import { today } from "@/lib/dates";
import { db } from "@/lib/db";
import { hasPage } from "@/lib/site-defaults";

const refresh = () => revalidatePath("/", "layout");
const optional = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`).default("");

const fields = z.object({
  title: z.string().trim().min(1, "The first field is needed.").max(200),
  detail: optional(300),
  body: optional(20000),
  link: z.union([z.literal(""), z.url({ protocol: /^https?$/, error: "Links start with https://" }).max(400)]).default(""),
  sort: z.coerce.number("Position must be a number.").int().min(0).max(999),
  published: z.literal("on").optional().transform(Boolean),
});

export async function saveContent(kind: Kind, id: number | null, _: ActionResult, data: FormData): Promise<ActionResult> {
  await requireUser("marketing");
  z.enum(KIND_IDS).parse(kind);
  const parsed = fields.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  const shape = KINDS[kind];
  if (v.published && "body" in shape && kind !== "team" && !v.body)
    return { error: `Fill in “${shape.body}” before you show this on the website.` };

  const sql = await db();
  if (id) {
    // The address of a guide stays the same when its title changes, so shared links keep working.
    await sql`UPDATE content SET ${sql(v)},
      published_on = CASE WHEN ${v.published && hasPage(kind)} THEN coalesce(published_on, ${today()}::date) ELSE published_on END
      WHERE id = ${id} AND kind = ${kind}`;
  } else {
    const row = { ...v, kind, slug: null as string | null, published_on: v.published && hasPage(kind) ? today() : null };
    if (hasPage(kind)) {
      const base = slugify(v.title);
      const taken = new Set((await sql`SELECT slug FROM content WHERE slug LIKE ${base + "%"}`).map((r) => r.slug));
      row.slug = base;
      for (let n = 2; taken.has(row.slug); n++) row.slug = `${base}-${n}`;
    }
    await sql`INSERT INTO content ${sql(row)}`;
  }
  refresh();
  return { ok: v.published ? "Saved. It’s on the website." : "Saved. It isn’t on the website." };
}

export async function deleteContent(id: number): Promise<ActionResult> {
  await requireUser("marketing");
  const sql = await db();
  await sql`DELETE FROM content WHERE id = ${id}`;
  refresh();
  return { ok: "Deleted." };
}

export async function setHandled(id: number, handled: boolean) {
  await requireUser("support", "leads", "people");
  const sql = await db();
  await sql`UPDATE messages SET handled = ${handled} WHERE id = ${id}`;
  refresh();
}

export async function deleteMessage(id: number): Promise<ActionResult> {
  await requireUser("support", "leads", "people");
  const sql = await db();
  await sql`DELETE FROM messages WHERE id = ${id}`;
  refresh();
  return { ok: "Deleted." };
}

export async function removeSubscriber(_: ActionResult, data: FormData): Promise<ActionResult> {
  await requireUser("support", "leads", "people");
  const email = String(data.get("email") ?? "").trim().toLowerCase();
  const sql = await db();
  const gone = await sql`DELETE FROM subscribers WHERE email = ${email} RETURNING email`;
  refresh();
  return gone.length ? { ok: `${email} is off the list.` } : { error: "That address isn’t on the list." };
}
