import "server-only";
import { today } from "./dates";
import { db, type Sql } from "./db";
import type { ProjectRow } from "./data";
import type {
  Candidate,
  Expense,
  HandbookPage,
  LeaveRequest,
  MarketingItem,
  Note,
  Opening,
  Person,
  TaskRow,
  Ticket,
  TicketRow,
  TimeEntry,
} from "./staff-types";
import { type Access, can, seesAllProjects, type TeamId } from "./teams";

const display = (sql: Sql, alias: string) => sql`coalesce(nullif(${sql(alias)}.name, ''), ${sql(alias)}.email)`;

/* ----------------------------------------------------------------- people */

const personColumns = (sql: Sql) => sql`
  u.id, u.email, coalesce(nullif(u.name, ''), u.email) AS name, u.job_title, u.phone, u.teams, u.active, u.started_on,
  u.password_hash IS NOT NULL AS joined,
  (SELECT max(ends_on) FROM leave_requests l WHERE l.user_id = u.id AND l.status = 'approved'
    AND ${today()}::date BETWEEN l.starts_on AND l.ends_on) AS away_until`;

/** Everyone who works here now, or everyone ever with `all`. */
export async function getPeople(all = false): Promise<Person[]> {
  const sql = await db();
  return sql<Person[]>`SELECT ${personColumns(sql)} FROM users u ${all ? sql`` : sql`WHERE u.active`} ORDER BY u.active DESC, 3`;
}

export async function getPerson(id: number): Promise<Person | undefined> {
  const sql = await db();
  const [row] = await sql<Person[]>`SELECT ${personColumns(sql)} FROM users u WHERE u.id = ${id}`;
  return row;
}

/* ----------------------------------------------- projects a person can see */

const projectVisible = (sql: Sql, user: Access) =>
  seesAllProjects(user)
    ? sql`true`
    : sql`(EXISTS (SELECT 1 FROM project_members m WHERE m.project_id = p.id AND m.user_id = ${user.id})
        OR EXISTS (SELECT 1 FROM tasks k WHERE k.project_id = p.id AND (k.assignee_id = ${user.id} OR k.team = ANY(${user.teams}::text[]))))`;

/** Prices are left out here. Pages that show them use getProjects(). */
export type VisibleProject = Omit<ProjectRow, "price_minor" | "paid_minor" | "plan">;

export async function getVisibleProjects(user: Access, filter: { person?: number } = {}): Promise<VisibleProject[]> {
  const sql = await db();
  return sql<VisibleProject[]>`
    SELECT p.id, p.client_id, p.package_id, p.title, p.summary, p.status, p.deadline, p.created_at, p.repo_url, p.preview_url, p.live_url,
      c.name AS client_name, c.business AS client_business
    FROM projects p JOIN clients c ON c.id = p.client_id
    WHERE ${projectVisible(sql, user)}
      ${filter.person ? sql`AND EXISTS (SELECT 1 FROM project_members m WHERE m.project_id = p.id AND m.user_id = ${filter.person})` : sql``}
    ORDER BY array_position(ARRAY['in_progress','awaiting_payment','completed','cancelled'], p.status), p.deadline NULLS LAST, p.id DESC`;
}

export async function canSeeProject(user: Access, id: number): Promise<boolean> {
  const sql = await db();
  const [row] = await sql`SELECT 1 FROM projects p WHERE p.id = ${id} AND ${projectVisible(sql, user)}`;
  return Boolean(row);
}

export async function getMembers(projectId: number) {
  const sql = await db();
  return sql<{ id: number; name: string; job_title: string; minutes: number }[]>`
    SELECT u.id, ${display(sql, "u")} AS name, u.job_title,
      coalesce((SELECT sum(minutes) FROM time_entries t WHERE t.project_id = m.project_id AND t.user_id = u.id), 0)::int AS minutes
    FROM project_members m JOIN users u ON u.id = m.user_id WHERE m.project_id = ${projectId} ORDER BY 2`;
}

/* ------------------------------------------------------------------ tasks */

const taskVisible = (sql: Sql, user: Access) =>
  can(user, "delivery")
    ? sql`true`
    : sql`(t.assignee_id = ${user.id} OR t.creator_id = ${user.id} OR t.team = ANY(${user.teams}::text[])
        OR (t.project_id IS NOT NULL AND ${projectVisible(sql, user)}))`;

export interface TaskFilter {
  assignee?: number;
  team?: TeamId;
  project?: number;
  ticket?: number;
  open?: boolean;
}

export async function getTasks(user: Access, filter: TaskFilter = {}): Promise<TaskRow[]> {
  const sql = await db();
  return sql<TaskRow[]>`
    SELECT t.*, p.title AS project_title, ${display(sql, "a")} AS assignee
    FROM tasks t LEFT JOIN projects p ON p.id = t.project_id LEFT JOIN users a ON a.id = t.assignee_id
    WHERE ${taskVisible(sql, user)}
      ${filter.assignee ? sql`AND t.assignee_id = ${filter.assignee}` : sql``}
      ${filter.team ? sql`AND t.team = ${filter.team}` : sql``}
      ${filter.project ? sql`AND t.project_id = ${filter.project}` : sql``}
      ${filter.ticket ? sql`AND t.ticket_id = ${filter.ticket}` : sql``}
      ${filter.open ? sql`AND t.status <> 'done'` : sql`AND (t.status <> 'done' OR t.done_at > now() - interval '30 days')`}
    ORDER BY array_position(ARRAY['urgent','high','normal','low'], t.priority), t.due_date NULLS LAST, t.id`;
}

/** Undefined when the task doesn't exist or this person may not see it. */
export async function getTask(user: Access, id: number) {
  const sql = await db();
  const [row] = await sql<(TaskRow & { creator: string; ticket_subject: string | null })[]>`
    SELECT t.*, p.title AS project_title, ${display(sql, "a")} AS assignee, ${display(sql, "c")} AS creator, k.subject AS ticket_subject
    FROM tasks t LEFT JOIN projects p ON p.id = t.project_id LEFT JOIN users a ON a.id = t.assignee_id
      JOIN users c ON c.id = t.creator_id LEFT JOIN tickets k ON k.id = t.ticket_id
    WHERE t.id = ${id} AND ${taskVisible(sql, user)}`;
  return row;
}

export async function getTaskComments(taskId: number): Promise<Note[]> {
  const sql = await db();
  return sql<Note[]>`
    SELECT n.id, n.body, n.created_at, ${display(sql, "u")} AS author
    FROM task_comments n JOIN users u ON u.id = n.author_id WHERE n.task_id = ${taskId} ORDER BY n.id DESC`;
}

/* ---------------------------------------------------------------- support */

const ticketVisible = (sql: Sql, user: Access) =>
  can(user, "support")
    ? sql`true`
    : sql`(t.assignee_id = ${user.id} OR EXISTS (SELECT 1 FROM tasks k WHERE k.ticket_id = t.id AND k.assignee_id = ${user.id}))`;

export async function getTickets(user: Access, filter: { assignee?: number; project?: number; open?: boolean } = {}): Promise<TicketRow[]> {
  const sql = await db();
  return sql<TicketRow[]>`
    SELECT t.*, coalesce(nullif(c.business, ''), c.name) AS client_name, p.title AS project_title, ${display(sql, "a")} AS assignee
    FROM tickets t LEFT JOIN clients c ON c.id = t.client_id LEFT JOIN projects p ON p.id = t.project_id LEFT JOIN users a ON a.id = t.assignee_id
    WHERE ${ticketVisible(sql, user)}
      ${filter.assignee ? sql`AND t.assignee_id = ${filter.assignee}` : sql``}
      ${filter.project ? sql`AND t.project_id = ${filter.project}` : sql``}
      ${filter.open ? sql`AND t.status <> 'solved'` : sql``}
    ORDER BY t.status = 'solved', array_position(ARRAY['urgent','high','normal','low'], t.priority), t.id DESC`;
}

export async function getTicket(user: Access, id: number): Promise<Ticket | undefined> {
  const sql = await db();
  const [row] = await sql<Ticket[]>`SELECT t.* FROM tickets t WHERE t.id = ${id} AND ${ticketVisible(sql, user)}`;
  return row;
}

export async function getTicketNotes(ticketId: number): Promise<Note[]> {
  const sql = await db();
  return sql<Note[]>`
    SELECT n.id, n.body, n.created_at, ${display(sql, "u")} AS author
    FROM ticket_notes n JOIN users u ON u.id = n.author_id WHERE n.ticket_id = ${ticketId} ORDER BY n.id DESC`;
}

/* ------------------------------------------------------------------ hours */

export async function getHours(from: string, to: string, userId?: number) {
  const sql = await db();
  return sql<(TimeEntry & { person: string; project_title: string | null })[]>`
    SELECT t.*, ${display(sql, "u")} AS person, p.title AS project_title
    FROM time_entries t JOIN users u ON u.id = t.user_id LEFT JOIN projects p ON p.id = t.project_id
    WHERE t.worked_on BETWEEN ${from} AND ${to} ${userId ? sql`AND t.user_id = ${userId}` : sql``}
    ORDER BY t.worked_on DESC, t.id DESC`;
}

/* -------------------------------------------------------------- marketing */

export async function getMarketing() {
  const sql = await db();
  return sql<(MarketingItem & { owner: string | null })[]>`
    SELECT m.*, ${display(sql, "u")} AS owner FROM marketing_items m LEFT JOIN users u ON u.id = m.owner_id
    ORDER BY m.publish_on NULLS LAST, m.id DESC`;
}

/* ------------------------------------------------------------------ money */

export async function getExpenses(filter: { person?: number; waiting?: boolean } = {}) {
  const sql = await db();
  return sql<(Expense & { person: string; project_title: string | null })[]>`
    SELECT e.*, ${display(sql, "u")} AS person, p.title AS project_title
    FROM expenses e JOIN users u ON u.id = e.user_id LEFT JOIN projects p ON p.id = e.project_id
    WHERE true ${filter.person ? sql`AND e.user_id = ${filter.person}` : sql``} ${filter.waiting ? sql`AND e.status = 'submitted'` : sql``}
    ORDER BY array_position(ARRAY['submitted','approved','paid','declined'], e.status), e.spent_on DESC, e.id DESC`;
}

/** Salaries for one month. Call only after checking for the money area. */
export async function getSalaries(month: string) {
  const sql = await db();
  return sql<
    { id: number; name: string; job_title: string; active: boolean; salary_minor: number | null; paid_minor: number | null; paid_on: string | null }[]
  >`
    SELECT u.id, ${display(sql, "u")} AS name, u.job_title, u.active, u.salary_minor, s.amount_minor AS paid_minor, s.paid_on
    FROM users u LEFT JOIN salary_payments s ON s.user_id = u.id AND s.month = ${month}
    WHERE u.active OR s.id IS NOT NULL ORDER BY 2`;
}

/** Money that really moved, month by month, newest first. */
export async function getMonthlyMoney(from: string) {
  const sql = await db();
  return sql<{ month: string; received: number; expenses: number; salaries: number }[]>`
    SELECT month, sum(received)::bigint AS received, sum(expenses)::bigint AS expenses, sum(salaries)::bigint AS salaries FROM (
      SELECT to_char(paid_on, 'YYYY-MM') AS month, amount_minor AS received, 0 AS expenses, 0 AS salaries FROM payments
      UNION ALL SELECT to_char(paid_on, 'YYYY-MM'), 0, amount_minor, 0 FROM expenses WHERE status = 'paid'
      UNION ALL SELECT to_char(paid_on, 'YYYY-MM'), 0, 0, amount_minor FROM salary_payments
    ) t WHERE month >= ${from} GROUP BY month ORDER BY month DESC`;
}

export async function getSpendingByCategory(from: string) {
  const sql = await db();
  return sql<{ category: string; total: number }[]>`
    SELECT category, sum(amount_minor)::bigint AS total FROM expenses
    WHERE status = 'paid' AND to_char(paid_on, 'YYYY-MM') >= ${from} GROUP BY category ORDER BY total DESC`;
}

/* --------------------------------------------------- time off and hiring */

export async function getLeave(filter: { person?: number; waiting?: boolean; from?: string } = {}) {
  const sql = await db();
  return sql<(LeaveRequest & { person: string })[]>`
    SELECT l.*, ${display(sql, "u")} AS person FROM leave_requests l JOIN users u ON u.id = l.user_id
    WHERE true ${filter.person ? sql`AND l.user_id = ${filter.person}` : sql``} ${filter.waiting ? sql`AND l.status = 'submitted'` : sql``}
      ${filter.from ? sql`AND l.ends_on >= ${filter.from}` : sql``}
    ORDER BY l.starts_on DESC, l.id DESC`;
}

export async function getAllOpenings() {
  const sql = await db();
  return sql<(Opening & { waiting: number; total: number })[]>`
    SELECT o.*, count(c.id)::int AS total, (count(c.id) FILTER (WHERE c.stage NOT IN ('hired','rejected')))::int AS waiting
    FROM job_openings o LEFT JOIN candidates c ON c.opening_id = o.id
    GROUP BY o.id ORDER BY array_position(ARRAY['open','draft','closed'], o.status), o.id DESC`;
}

export async function getOpening(id: number): Promise<Opening | undefined> {
  const sql = await db();
  const [row] = await sql<Opening[]>`SELECT * FROM job_openings WHERE id = ${id}`;
  return row;
}

export async function getCandidates(openingId: number): Promise<Candidate[]> {
  const sql = await db();
  return sql<Candidate[]>`SELECT * FROM candidates WHERE opening_id = ${openingId} ORDER BY id DESC`;
}

export async function getCandidate(id: number) {
  const sql = await db();
  const [row] = await sql<(Candidate & { job_title: string; team: TeamId })[]>`
    SELECT c.*, o.title AS job_title, o.team FROM candidates c JOIN job_openings o ON o.id = c.opening_id WHERE c.id = ${id}`;
  return row;
}

/* ---------------------------------------------------------------- company */

export async function getHandbook(team?: TeamId) {
  const sql = await db();
  return sql<Pick<HandbookPage, "id" | "title" | "team" | "updated_at">[]>`
    SELECT id, title, team, updated_at FROM handbook_pages ${team ? sql`WHERE team = ${team}` : sql``} ORDER BY team NULLS FIRST, title`;
}

export async function getHandbookPage(id: number) {
  const sql = await db();
  const [row] = await sql<(HandbookPage & { author: string })[]>`
    SELECT h.*, ${display(sql, "u")} AS author FROM handbook_pages h JOIN users u ON u.id = h.author_id WHERE h.id = ${id}`;
  return row;
}

export async function getAnnouncements(limit: number) {
  const sql = await db();
  return sql<{ id: number; author_id: number; title: string; body: string; author: string; created_at: Date }[]>`
    SELECT a.*, ${display(sql, "u")} AS author FROM announcements a JOIN users u ON u.id = a.author_id ORDER BY a.id DESC LIMIT ${limit}`;
}

export async function getActivity(before?: number) {
  const sql = await db();
  return sql<{ id: number; body: string; href: string | null; created_at: Date; person: string }[]>`
    SELECT a.id, a.body, a.href, a.created_at, ${display(sql, "u")} AS person FROM activity a JOIN users u ON u.id = a.user_id
    ${before ? sql`WHERE a.id < ${before}` : sql``} ORDER BY a.id DESC LIMIT 100`;
}

/** Open work per team. Counts only, so everyone can see how busy each team is. */
export async function getTeamLoad() {
  const sql = await db();
  const rows = await sql<{ team: TeamId; open: number; late: number }[]>`
    SELECT team, count(*)::int AS open, (count(*) FILTER (WHERE due_date < ${today()}::date))::int AS late
    FROM tasks WHERE status <> 'done' GROUP BY team`;
  return new Map(rows.map((r) => [r.team, r]));
}
