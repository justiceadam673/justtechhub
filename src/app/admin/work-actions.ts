"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
import { logActivity } from "@/lib/activity";
import { requireUser } from "@/lib/auth";
import { formatHours, parseHours, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { day, keyOf, link, optionalDay, optionalId, read, refresh, required, team, text } from "@/lib/forms";
import { canSeeProject, getTask, getTicket } from "@/lib/staff-data";
import { CHANNELS, MARKETING_STATUSES, PRIORITIES, TASK_KINDS, TASK_STATUSES, TICKET_STATUSES } from "@/lib/staff-types";
import { can } from "@/lib/teams";

const NO_PROJECT = "You don’t work on that project. Ask the Projects team to add you.";

/** Only people who still work here can be given work. */
async function isColleague(id: number | null) {
  if (id === null) return true;
  const sql = await db();
  const [row] = await sql`SELECT 1 FROM users WHERE id = ${id} AND active`;
  return Boolean(row);
}

/* ------------------------------------------------------------------ tasks */

const taskFields = z
  .object({
    title: required("A title"),
    details: text(8000),
    kind: keyOf(TASK_KINDS),
    team,
    project_id: optionalId,
    assignee_id: optionalId,
    priority: keyOf(PRIORITIES),
    due_date: optionalDay,
  })
  .strip();

/** Being given a task on a project puts someone on that project. */
async function joinProject(projectId: number | null, userId: number | null) {
  if (!projectId || !userId) return;
  const sql = await db();
  await sql`INSERT INTO project_members (project_id, user_id) VALUES (${projectId}, ${userId}) ON CONFLICT DO NOTHING`;
}

export async function createTask(ticketId: number | null, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const { value, error } = read(taskFields, data);
  if (error !== undefined) return { error };
  if (value.project_id && !(await canSeeProject(user, value.project_id))) return { error: NO_PROJECT };
  if (!(await isColleague(value.assignee_id))) return { error: "Choose someone who works here now." };
  if (ticketId && !(await getTicket(user, ticketId))) return { error: "This support request no longer exists." };
  const sql = await db();
  const [row] = await sql`INSERT INTO tasks ${sql({ ...value, ticket_id: ticketId, creator_id: user.id })} RETURNING id`;
  await joinProject(value.project_id, value.assignee_id);
  refresh();
  redirect(`/admin/tasks/${row.id}`);
}

export async function updateTask(id: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const before = await getTask(user, id);
  if (!before) return { error: "This task no longer exists." };
  const { value, error } = read(taskFields, data);
  if (error !== undefined) return { error };
  if (value.project_id && value.project_id !== before.project_id && !(await canSeeProject(user, value.project_id))) return { error: NO_PROJECT };
  if (value.assignee_id !== before.assignee_id && !(await isColleague(value.assignee_id))) return { error: "Choose someone who works here now." };
  const sql = await db();
  await sql`UPDATE tasks SET ${sql(value)} WHERE id = ${id}`;
  await joinProject(value.project_id, value.assignee_id);
  refresh();
  return { ok: "Saved." };
}

export async function setTaskStatus(id: number, data: FormData) {
  const user = await requireUser();
  const status = keyOf(TASK_STATUSES).parse(data.get("value"));
  const task = await getTask(user, id);
  if (!task || task.status === status) return;
  const sql = await db();
  await sql.begin(async (tx) => {
    await tx`UPDATE tasks SET status = ${status}, done_at = ${status === "done" ? tx`now()` : null} WHERE id = ${id}`;
    await tx`INSERT INTO task_comments (task_id, author_id, body) VALUES (${id}, ${user.id}, ${`Moved to “${TASK_STATUSES[status]}”.`})`;
  });
  refresh();
}

export async function commentOnTask(id: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser();
  if (!(await getTask(user, id))) return { error: "This task no longer exists." };
  const { value, error } = read(z.object({ body: required("A comment", 4000) }), data);
  if (error !== undefined) return { error };
  const sql = await db();
  await sql`INSERT INTO task_comments (task_id, author_id, body) VALUES (${id}, ${user.id}, ${value.body})`;
  refresh();
  return { ok: "Added." };
}

export async function deleteTask(id: number): Promise<ActionResult> {
  const user = await requireUser();
  const task = await getTask(user, id);
  if (task) {
    if (task.creator_id !== user.id && !can(user, "delivery")) return { error: "Only the person who made this task, or the Projects team, can delete it." };
    const sql = await db();
    await sql`DELETE FROM tasks WHERE id = ${id}`;
    await logActivity(user, `Deleted the task ${task.title}`);
  }
  refresh();
  redirect("/admin/tasks");
}

/* --------------------------------------------------------- people on projects */

export async function addMember(projectId: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  await requireUser("delivery");
  const id = optionalId.safeParse(data.get("user_id"));
  if (!id.success || !id.data || !(await isColleague(id.data))) return { error: "Choose someone." };
  await joinProject(projectId, id.data);
  refresh();
  return { ok: "Added." };
}

export async function removeMember(projectId: number, userId: number): Promise<ActionResult> {
  await requireUser("delivery");
  const sql = await db();
  await sql`DELETE FROM project_members WHERE project_id = ${projectId} AND user_id = ${userId}`;
  refresh();
  return { ok: "Removed." };
}

/* ------------------------------------------------------------------ hours */

export async function logHours(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser();
  const { value, error } = read(z.object({ hours: z.string(), worked_on: day, project_id: optionalId, note: text(500) }), data);
  if (error !== undefined) return { error };
  const minutes = parseHours(value.hours);
  if (!minutes) return { error: "Enter hours such as 2, 1.5 or 1:30." };
  if (value.worked_on > today()) return { error: "The day can’t be in the future." };
  if (value.project_id && !(await canSeeProject(user, value.project_id))) return { error: NO_PROJECT };
  const sql = await db();
  const [{ total }] = await sql`SELECT coalesce(sum(minutes), 0)::int AS total FROM time_entries
    WHERE user_id = ${user.id} AND worked_on = ${value.worked_on}`;
  if (total + minutes > 1440) return { error: "That adds up to more than 24 hours in one day." };
  await sql`INSERT INTO time_entries (user_id, project_id, minutes, worked_on, note)
    VALUES (${user.id}, ${value.project_id}, ${minutes}, ${value.worked_on}, ${value.note})`;
  refresh();
  return { ok: `${formatHours(minutes)} added.` };
}

export async function deleteHours(id: number): Promise<ActionResult> {
  const user = await requireUser();
  const sql = await db();
  await sql`DELETE FROM time_entries WHERE id = ${id} AND user_id = ${user.id}`;
  refresh();
  return { ok: "Removed." };
}

/* ---------------------------------------------------------------- support */

const ticketFields = z
  .object({
    subject: required("A subject"),
    details: text(8000),
    client_id: optionalId,
    project_id: optionalId,
    priority: keyOf(PRIORITIES),
    assignee_id: optionalId,
  })
  .strip();

/** A project always belongs to one client, so it decides the client of the request. */
async function withClient<T extends { client_id: number | null; project_id: number | null }>(value: T): Promise<T> {
  if (!value.project_id) return value;
  const sql = await db();
  const [project] = await sql`SELECT client_id FROM projects WHERE id = ${value.project_id}`;
  return project ? { ...value, client_id: project.client_id } : { ...value, project_id: null };
}

export async function createTicket(_: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("support");
  const { value, error } = read(ticketFields, data);
  if (error !== undefined) return { error };
  if (!(await isColleague(value.assignee_id))) return { error: "Choose someone who works here now." };
  const sql = await db();
  const [row] = await sql`INSERT INTO tickets ${sql({ ...(await withClient(value)), creator_id: user.id })} RETURNING id`;
  refresh();
  redirect(`/admin/support/${row.id}`);
}

export async function updateTicket(id: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser("support");
  const before = await getTicket(user, id);
  if (!before) return { error: "This request no longer exists." };
  const { value, error } = read(ticketFields, data);
  if (error !== undefined) return { error };
  if (value.assignee_id !== before.assignee_id && !(await isColleague(value.assignee_id))) return { error: "Choose someone who works here now." };
  const sql = await db();
  await sql`UPDATE tickets SET ${sql(await withClient(value))} WHERE id = ${id}`;
  refresh();
  return { ok: "Saved." };
}

export async function setTicketStatus(id: number, data: FormData) {
  const user = await requireUser();
  const status = keyOf(TICKET_STATUSES).parse(data.get("value"));
  const ticket = await getTicket(user, id);
  if (!ticket || ticket.status === status) return;
  const sql = await db();
  await sql.begin(async (tx) => {
    await tx`UPDATE tickets SET status = ${status}, solved_at = ${status === "solved" ? tx`now()` : null} WHERE id = ${id}`;
    await tx`INSERT INTO ticket_notes (ticket_id, author_id, body) VALUES (${id}, ${user.id}, ${`Marked as “${TICKET_STATUSES[status]}”.`})`;
  });
  refresh();
}

export async function addTicketNote(id: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  const user = await requireUser();
  if (!(await getTicket(user, id))) return { error: "This request no longer exists." };
  const { value, error } = read(z.object({ body: required("A note", 4000) }), data);
  if (error !== undefined) return { error };
  const sql = await db();
  await sql`INSERT INTO ticket_notes (ticket_id, author_id, body) VALUES (${id}, ${user.id}, ${value.body})`;
  refresh();
  return { ok: "Added." };
}

/* -------------------------------------------------------------- marketing */

const marketingFields = z
  .object({
    title: required("A title"),
    channel: z.enum(CHANNELS),
    details: text(8000),
    link,
    publish_on: optionalDay,
    owner_id: optionalId,
  })
  .strip();

export async function saveMarketing(id: number | null, _: ActionResult, data: FormData): Promise<ActionResult> {
  await requireUser("marketing");
  const { value, error } = read(marketingFields, data);
  if (error !== undefined) return { error };
  const sql = await db();
  if (id) await sql`UPDATE marketing_items SET ${sql(value)} WHERE id = ${id}`;
  else await sql`INSERT INTO marketing_items ${sql(value)}`;
  refresh();
  return { ok: id ? "Saved." : "Added to the plan." };
}

export async function setMarketingStatus(id: number, data: FormData) {
  await requireUser("marketing");
  const status = keyOf(MARKETING_STATUSES).parse(data.get("value"));
  const sql = await db();
  await sql`UPDATE marketing_items SET status = ${status} WHERE id = ${id}`;
  refresh();
}

export async function deleteMarketing(id: number): Promise<ActionResult> {
  await requireUser("marketing");
  const sql = await db();
  await sql`DELETE FROM marketing_items WHERE id = ${id}`;
  refresh();
  return { ok: "Deleted." };
}
