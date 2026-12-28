"use server";

import type { ActionResult } from "@/components/ActionForm";
import { z } from "zod";
import { logActivity } from "@/lib/activity";
import { requireUser } from "@/lib/auth";
import { countriesIn } from "@/lib/countries";
import { db } from "@/lib/db";
import { keyOf, read, refresh, text } from "@/lib/forms";
import { TOPIC_IDS, type TopicId } from "@/lib/problem-list";
import type { ProblemQuestion } from "@/lib/problem-search";
import { findProblems, PROBLEM_STATUS } from "@/lib/problems";

const questionShape = z.object({
  region: z.string().refine((r) => countriesIn(r) !== null),
  topic: z.enum(TOPIC_IDS as [TopicId, ...TopicId[]]).nullable(),
  word: z.string().max(80),
});

/** The problem is looked up again, so nothing the browser sends is stored. */
export async function saveProblem(question: ProblemQuestion, ref: string): Promise<ActionResult> {
  const user = await requireUser("leads");
  const asked = questionShape.parse(question);
  const problem = (await findProblems(asked)).problems.find((p) => p.ref === ref);
  if (!problem) return { error: "Search again, then save it." };
  const sql = await db();
  const [row] = await sql`INSERT INTO problems_saved (ref, region, problem, saved_by) VALUES (${problem.ref}, ${asked.region}, ${sql.json(problem as never)}, ${user.id})
    ON CONFLICT (ref, region) DO NOTHING RETURNING id`;
  if (row) await logActivity(user, `Saved the problem “${problem.title}”`, "/admin/problems/saved");
  refresh();
  return { ok: "Saved." };
}

const savedFields = z.object({ status: keyOf(PROBLEM_STATUS), notes: text(4000) }).strip();

export async function updateProblem(id: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  await requireUser("leads");
  const { value, error } = read(savedFields, data);
  if (error !== undefined) return { error };
  const sql = await db();
  const { count } = await sql`UPDATE problems_saved SET ${sql(value)} WHERE id = ${id}`;
  refresh();
  return count ? { ok: "Saved." } : { error: "This problem was removed." };
}

export async function removeProblem(id: number): Promise<ActionResult> {
  await requireUser("leads");
  const sql = await db();
  await sql`DELETE FROM problems_saved WHERE id = ${id}`;
  refresh();
  return { ok: "Removed." };
}
