"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
import { requireUser } from "@/lib/auth";
import { slugify } from "@/lib/content-kinds";
import { db } from "@/lib/db";
import { checkbox, link, read, refresh, required, text } from "@/lib/forms";
import { canSeeProject } from "@/lib/staff-data";
import { MAX_PICTURE_BYTES, MAX_PICTURES, type Picture, pictureType } from "@/lib/work";

const side = z.coerce.number().int().min(1).max(20000);

/** Keeps a picture until the project it belongs to is saved. */
export async function uploadPicture(data: FormData): Promise<{ picture: Picture; error?: never } | { error: string; picture?: never }> {
  await requireUser("marketing");
  const file = data.get("file");
  const size = z.object({ width: side, height: side }).safeParse({ width: data.get("width"), height: data.get("height") });
  if (!(file instanceof File) || !size.success) return { error: "That picture couldn’t be read." };
  if (file.size > MAX_PICTURE_BYTES) return { error: "That picture is too large." };
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = pictureType(bytes);
  if (!type) return { error: "Pictures must be JPG, PNG or WebP." };
  const { width, height } = size.data;
  const sql = await db();
  // Pictures from forms nobody saved.
  await sql`DELETE FROM portfolio_pictures WHERE work_id IS NULL AND created_at < now() - interval '2 days'`;
  const [row] = await sql<{ id: string }[]>`INSERT INTO portfolio_pictures (type, data, width, height) VALUES (${type}, ${bytes}, ${width}, ${height}) RETURNING id`;
  return { picture: { id: row.id, src: `/work/pictures/${row.id}`, width, height } };
}

const fields = z.object({
  name: required("A name", 120),
  what: text(160),
  url: link,
  does: text(2000),
  story: text(10000),
  home: checkbox,
  published: checkbox,
  pictures: z
    .string()
    .transform((ids) => ids.split(",").filter(Boolean))
    .pipe(z.array(z.uuid()).max(MAX_PICTURES, `A project can have up to ${MAX_PICTURES} pictures.`)),
});

export async function saveWork(id: number | null, projectId: number | null, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("marketing");
  const { value, error } = read(fields, data);
  if (error !== undefined) return { error };
  const { pictures, ...v } = value;
  if (v.published && !pictures.length) return { error: "Add at least one picture before you show this on the website." };
  if (!id && projectId && !(await canSeeProject(user, projectId))) return { error: "You can’t add that project." };

  const sql = await db();
  const saved = await sql.begin(async (tx) => {
    // One save at a time, so two new projects never get the same address or place.
    await tx`LOCK TABLE portfolio IN SHARE ROW EXCLUSIVE MODE`;
    let workId = id;
    if (workId) {
      const rows = await tx`UPDATE portfolio SET ${tx(v)} WHERE id = ${workId} RETURNING id`;
      if (!rows.length) return false;
    } else {
      const base = slugify(v.name);
      const taken = new Set((await tx`SELECT slug FROM portfolio`).map((r) => r.slug));
      let slug = base;
      for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
      const [row] = await tx`INSERT INTO portfolio ${tx({ ...v, slug, project_id: projectId })} RETURNING id`;
      workId = row.id as number;
      await tx`UPDATE portfolio SET sort = (SELECT min(sort) - 1 FROM portfolio) WHERE id = ${workId}`;
    }
    await tx`DELETE FROM portfolio_pictures WHERE work_id = ${workId} AND NOT (id = ANY(${pictures}::uuid[]))`;
    for (const [sort, picture] of pictures.entries())
      await tx`UPDATE portfolio_pictures SET work_id = ${workId}, sort = ${sort} WHERE id = ${picture} AND (work_id IS NULL OR work_id = ${workId})`;
    return true;
  });
  if (!saved) return { error: "This project has been deleted." };
  refresh();
  if (!id) redirect("/admin/portfolio");
  return { ok: v.published ? "Saved. It’s on the website." : "Saved. It isn’t on the website." };
}

/** Swaps a project with the one before or after it. */
export async function moveWork(id: number, by: -1 | 1) {
  await requireUser("marketing");
  const sql = await db();
  await sql.begin(async (tx) => {
    await tx`LOCK TABLE portfolio IN SHARE ROW EXCLUSIVE MODE`;
    const ids = (await tx`SELECT id FROM portfolio ORDER BY sort, id`).map((r) => r.id as number);
    const from = ids.indexOf(id);
    const to = from + (by < 0 ? -1 : 1);
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    await tx`UPDATE portfolio SET sort = array_position(${ids}::int[], id)`;
  });
  refresh();
}

export async function deleteWork(id: number): Promise<ActionResult> {
  await requireUser("marketing");
  const sql = await db();
  await sql`DELETE FROM portfolio WHERE id = ${id}`;
  refresh();
  redirect("/admin/portfolio");
}
