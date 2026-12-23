"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
import { logActivity } from "@/lib/activity";
import { acceptInvite, createInvite, requireUser, startSession, type User } from "@/lib/auth";
import { today } from "@/lib/dates";
import { db } from "@/lib/db";
import { day, email, keyOf, link, optionalDay, read, refresh, required, team, text } from "@/lib/forms";
import { clientIp, withinLimit } from "@/lib/ratelimit";
import { getPerson } from "@/lib/staff-data";
import { CANDIDATE_STAGES, JOB_KINDS, LEAVE_KINDS, OPENING_STATUSES } from "@/lib/staff-types";
import { isLeader, mayDecide, mayEditPage, mayManage, TEAM_IDS, type TeamId, teamNames } from "@/lib/teams";

/* ------------------------------------------------------------------ staff */

const personFields = z
  .object({
    name: required("A name"),
    email: z.email("That email address doesn’t look right.").max(200).transform((v) => v.toLowerCase()),
    job_title: text(120),
    phone: text(40),
    started_on: optionalDay,
  })
  .strip();

const PROTECTED = "Only Leadership can change people in Leadership, Finance or People, or put someone there.";

const readTeams = (data: FormData) => TEAM_IDS.filter((t) => data.getAll("teams").includes(t));

export async function addPerson(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("people");
  const { value, error } = read(personFields, data);
  if (error !== undefined) return { error };
  const teams = readTeams(data);
  if (!teams.length) return { error: "Choose at least one team." };
  if (!mayManage(user, teams)) return { error: PROTECTED };
  const sql = await db();
  const [person] = await sql`INSERT INTO users ${sql({ ...value, teams })} ON CONFLICT (email) DO NOTHING RETURNING id`;
  if (!person) return { error: "Someone with that email is already on your staff list." };
  const path = await createInvite(person.id);
  await logActivity(user, `Added ${value.name} to ${teamNames(teams)}`, `/admin/people/${person.id}`);
  refresh();
  return { ok: `${value.name} is added. Send them this link to choose a password. It works once, for 7 days.`, link: path };
}

/** The person to change, or the reason this user may not. */
async function managed(user: User, id: number) {
  const person = await getPerson(id);
  if (!person) return { error: "This person no longer exists." };
  if (!mayManage(user, person.teams)) return { error: PROTECTED };
  return { person };
}

export async function updatePerson(id: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("people");
  const { person, error: refused } = await managed(user, id);
  if (!person) return { error: refused };
  const { value, error } = read(personFields, data);
  if (error !== undefined) return { error };
  const teams = readTeams(data);
  if (!teams.length) return { error: "Choose at least one team." };
  if (!mayManage(user, teams)) return { error: PROTECTED };
  const sql = await db();
  const problem = await sql.begin(async (tx) => {
    // Locking every leader stops two of them from removing each other at the same moment.
    const leaders = await tx`SELECT id FROM users WHERE active AND password_hash IS NOT NULL AND 'leadership' = ANY(teams) FOR UPDATE`;
    if (!teams.includes("leadership") && leaders.length === 1 && leaders[0].id === id)
      return "This is the only person in Leadership. Put someone else there first.";
    const [taken] = await tx`SELECT 1 FROM users WHERE email = ${value.email} AND id <> ${id}`;
    if (taken) return "Someone else on your staff list has that email.";
    await tx`UPDATE users SET ${tx({ ...value, teams })} WHERE id = ${id}`;
    return null;
  });
  if (problem) return { error: problem };
  const moved = [...person.teams].sort().join() !== [...teams].sort().join();
  await logActivity(user, moved ? `Moved ${value.name} to ${teamNames(teams)}` : `Changed the details of ${value.name}`, `/admin/people/${id}`);
  refresh();
  return { ok: "Saved." };
}

export async function invitePerson(id: number): Promise<ActionResult> {
  const user = await requireUser("people");
  const { person, error } = await managed(user, id);
  if (!person) return { error };
  if (!person.active) return { error: "Give them access again first." };
  const path = await createInvite(id);
  await logActivity(user, `Made a sign-in link for ${person.name}`, `/admin/people/${id}`);
  return { ok: "Send them this link. It works once, for 7 days, and replaces any earlier one.", link: path };
}

/** People who leave keep their history. Their open work goes back to being unassigned. */
export async function setActive(id: number, active: boolean): Promise<ActionResult> {
  const user = await requireUser("people");
  if (id === user.id) return { error: "You can’t remove your own access." };
  const { person, error } = await managed(user, id);
  if (!person) return { error };
  const sql = await db();
  const problem = await sql.begin(async (tx) => {
    const leaders = await tx`SELECT id FROM users WHERE active AND password_hash IS NOT NULL AND 'leadership' = ANY(teams) FOR UPDATE`;
    if (!active && leaders.length === 1 && leaders[0].id === id) return "This is the only person in Leadership.";
    await tx`UPDATE users SET active = ${active === true} WHERE id = ${id}`;
    if (active) return null;
    await tx`DELETE FROM sessions WHERE user_id = ${id}`;
    await tx`DELETE FROM invites WHERE user_id = ${id}`;
    await tx`UPDATE tasks SET assignee_id = NULL WHERE assignee_id = ${id} AND status <> 'done'`;
    await tx`UPDATE tickets SET assignee_id = NULL WHERE assignee_id = ${id} AND status <> 'solved'`;
    await tx`UPDATE leads SET owner_id = NULL WHERE owner_id = ${id} AND stage NOT IN ('won', 'lost')`;
    await tx`UPDATE marketing_items SET owner_id = NULL WHERE owner_id = ${id} AND status <> 'published'`;
    await tx`DELETE FROM project_members m USING projects p WHERE m.user_id = ${id} AND p.id = m.project_id AND p.status NOT IN ('completed', 'cancelled')`;
    return null;
  });
  if (problem) return { error: problem };
  await logActivity(user, active ? `Gave ${person.name} access again` : `Removed access for ${person.name}`, `/admin/people/${id}`);
  refresh();
  return { ok: active ? "They can sign in again." : "Their access is removed." };
}

export async function join(token: string, _: ActionResult, data: FormData): Promise<ActionResult> {
  if (!(await withinLimit(`join:${await clientIp()}`, 40, 900))) return { error: "Too many attempts. Please wait 15 minutes." };
  const password = String(data.get("password") ?? "");
  if (password.length < 10) return { error: "Use at least 10 characters." };
  if (password !== data.get("again")) return { error: "The two passwords don’t match." };
  const id = await acceptInvite(String(token), password);
  if (!id) return { error: "This link has been used or has run out. Ask for a new one." };
  await startSession(id);
  redirect("/admin");
}

export async function updateMyDetails(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const { value, error } = read(z.object({ name: required("Your name"), phone: text(40) }), data);
  if (error !== undefined) return { error };
  const sql = await db();
  await sql`UPDATE users SET ${sql(value)} WHERE id = ${user.id}`;
  refresh();
  return { ok: "Saved." };
}

/* --------------------------------------------------------------- time off */

export async function requestLeave(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const { value, error } = read(z.object({ kind: z.enum(LEAVE_KINDS), starts_on: day, ends_on: day, reason: text(1000) }), data);
  if (error !== undefined) return { error };
  if (value.ends_on < value.starts_on) return { error: "The last day can’t be before the first day." };
  const sql = await db();
  const problem = await sql.begin(async (tx) => {
    await tx`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`;
    const [clash] = await tx`SELECT 1 FROM leave_requests WHERE user_id = ${user.id} AND status <> 'declined'
      AND starts_on <= ${value.ends_on} AND ends_on >= ${value.starts_on}`;
    if (clash) return "You already have time off, or a request, on some of these days.";
    await tx`INSERT INTO leave_requests ${tx({ ...value, user_id: user.id })}`;
    return null;
  });
  if (problem) return { error: problem };
  refresh();
  return { ok: "Sent for approval." };
}

export async function decideLeave(id: number, approve: boolean): Promise<ActionResult> {
  const user = await requireUser("people");
  const sql = await db();
  const [request] = await sql`SELECT l.user_id, u.name FROM leave_requests l JOIN users u ON u.id = l.user_id WHERE l.id = ${id}`;
  if (!request) return { error: "This request no longer exists." };
  if (!mayDecide(user, "people", request.user_id)) return { error: "Someone else has to approve your own time off." };
  const [done] = await sql`UPDATE leave_requests SET status = ${approve ? "approved" : "declined"}, decided_by = ${user.id}
    WHERE id = ${id} AND status = 'submitted' RETURNING id`;
  if (!done) return { error: "Someone has already decided this." };
  await logActivity(user, `${approve ? "Approved" : "Declined"} time off for ${request.name}`, "/admin/leave");
  refresh();
  return { ok: approve ? "Approved." : "Declined." };
}

/** People can take back their own request until the time off has started. */
export async function cancelLeave(id: number): Promise<ActionResult> {
  const user = await requireUser();
  const sql = await db();
  const [gone] = await sql`DELETE FROM leave_requests WHERE id = ${id} AND user_id = ${user.id}
    AND (status = 'submitted' OR (status = 'approved' AND starts_on > ${today()})) RETURNING id`;
  if (!gone) return { error: "This can’t be cancelled any more. Speak to the People team." };
  refresh();
  return { ok: "Cancelled." };
}

/* ----------------------------------------------------------------- hiring */

const openingFields = z
  .object({
    title: required("A job title", 120),
    team,
    location: text(120),
    kind: z.enum(JOB_KINDS),
    description: text(8000),
    status: keyOf(OPENING_STATUSES),
  })
  .strip();

export async function saveOpening(id: number | null, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("people");
  const { value, error } = read(openingFields, data);
  if (error !== undefined) return { error };
  const sql = await db();
  if (id) {
    await sql`UPDATE job_openings SET ${sql(value)} WHERE id = ${id}`;
    refresh();
    return { ok: "Saved." };
  }
  const [row] = await sql`INSERT INTO job_openings ${sql(value)} RETURNING id`;
  await logActivity(user, `Added the job ${value.title}`, `/admin/hiring/${row.id}`);
  refresh();
  redirect(`/admin/hiring/${row.id}`);
}

const candidateFields = z.object({ name: required("A name"), email, phone: text(40), link, notes: text(4000) }).strip();

export async function saveCandidate(openingId: number, id: number | null, _: ActionResult, data: FormData): Promise<ActionResult> {
  await requireUser("people");
  const { value, error } = read(candidateFields, data);
  if (error !== undefined) return { error };
  const sql = await db();
  if (id) await sql`UPDATE candidates SET ${sql(value)} WHERE id = ${id}`;
  else await sql`INSERT INTO candidates ${sql({ ...value, opening_id: openingId })}`;
  refresh();
  return { ok: id ? "Saved." : "Added." };
}

export async function setCandidateStage(id: number, data: FormData) {
  await requireUser("people");
  const stage = keyOf(CANDIDATE_STAGES).parse(data.get("value"));
  const sql = await db();
  await sql`UPDATE candidates SET stage = ${stage} WHERE id = ${id}`;
  refresh();
}

/** Someone who applied can ask for their details to be erased. */
export async function deleteCandidate(id: number): Promise<ActionResult> {
  await requireUser("people");
  const sql = await db();
  await sql`DELETE FROM candidates WHERE id = ${id}`;
  refresh();
  return { ok: "Deleted." };
}

/* -------------------------------------------------- handbook and announcements */

const pageFields = z
  .object({
    title: required("A title"),
    team: z.union([z.literal("").transform(() => null), team]).default(null),
    body: required("Some text", 40000),
  })
  .strip();

export async function savePage(id: number | null, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const { value, error } = read(pageFields, data);
  if (error !== undefined) return { error };
  const sql = await db();
  let pageId = id;
  if (id) {
    const [page] = await sql<{ team: TeamId | null; author_id: number }[]>`SELECT team, author_id FROM handbook_pages WHERE id = ${id}`;
    if (!page) return { error: "This page no longer exists." };
    if (!mayEditPage(user, page)) return { error: "Only its author, its team or the People team can change this page." };
    await sql`UPDATE handbook_pages SET ${sql(value)}, updated_at = now() WHERE id = ${id}`;
  } else {
    const [row] = await sql`INSERT INTO handbook_pages ${sql({ ...value, author_id: user.id })} RETURNING id`;
    pageId = row.id;
    await logActivity(user, `Wrote the handbook page ${value.title}`, `/admin/handbook/${row.id}`);
  }
  refresh();
  redirect(`/admin/handbook/${pageId}`);
}

export async function deletePage(id: number): Promise<ActionResult> {
  const user = await requireUser();
  const sql = await db();
  const [page] = await sql<{ team: TeamId | null; author_id: number; title: string }[]>`SELECT team, author_id, title FROM handbook_pages WHERE id = ${id}`;
  if (page && !mayEditPage(user, page)) return { error: "Only its author, its team or the People team can delete this page." };
  if (page) {
    await sql`DELETE FROM handbook_pages WHERE id = ${id}`;
    await logActivity(user, `Deleted the handbook page ${page.title}`);
  }
  refresh();
  redirect("/admin/handbook");
}

export async function announce(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("company", "people");
  const { value, error } = read(z.object({ title: required("A headline"), body: text(4000) }), data);
  if (error !== undefined) return { error };
  const sql = await db();
  await sql`INSERT INTO announcements ${sql({ ...value, author_id: user.id })}`;
  refresh();
  return { ok: "Everyone will see this on their day." };
}

export async function deleteAnnouncement(id: number): Promise<ActionResult> {
  const user = await requireUser("company", "people");
  const sql = await db();
  await sql`DELETE FROM announcements WHERE id = ${id} ${isLeader(user) ? sql`` : sql`AND author_id = ${user.id}`}`;
  refresh();
  return { ok: "Removed." };
}
