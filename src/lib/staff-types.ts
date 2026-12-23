import type { TeamId } from "./teams";

/** Each list pairs the stored value with what people read. */
export const TASK_STATUSES = { todo: "To do", doing: "Doing", review: "In review", done: "Done" } as const;
export const TASK_KINDS = { task: "Task", feature: "Feature", bug: "Bug", release: "Release" } as const;
export const PRIORITIES = { urgent: "Urgent", high: "High", normal: "Normal", low: "Low" } as const;
export const TICKET_STATUSES = { open: "New", working: "Being fixed", waiting: "Waiting for the client", solved: "Solved" } as const;
export const MARKETING_STATUSES = { idea: "Idea", making: "Being made", ready: "Ready", published: "Published" } as const;
export const EXPENSE_STATUSES = { submitted: "Waiting for approval", approved: "Approved, not paid yet", paid: "Paid", declined: "Declined" } as const;
export const LEAVE_STATUSES = { submitted: "Waiting for approval", approved: "Approved", declined: "Declined" } as const;
export const OPENING_STATUSES = { draft: "Draft", open: "Open", closed: "Closed" } as const;
export const CANDIDATE_STAGES = { applied: "Applied", interview: "Interview", offer: "Offer made", hired: "Hired", rejected: "Not a match" } as const;

export const CHANNELS = ["Instagram", "Facebook", "LinkedIn", "X", "TikTok", "YouTube", "WhatsApp", "Email", "Website", "Event", "Paid ads", "Other"] as const;
export const EXPENSE_CATEGORIES = ["Hosting and domains", "Software", "Equipment", "Internet and phone", "Transport", "Marketing", "Contractors", "Office", "Training", "Other"] as const;
export const LEAVE_KINDS = ["Holiday", "Sick", "Family", "Study", "Other"] as const;
export const JOB_KINDS = ["Full time", "Part time", "Contract", "Internship"] as const;

export type TaskStatus = keyof typeof TASK_STATUSES;
export type TicketStatus = keyof typeof TICKET_STATUSES;
export type Priority = keyof typeof PRIORITIES;

/** What any colleague may see. Salaries are never part of this. */
export interface Person {
  id: number;
  email: string;
  name: string;
  job_title: string;
  phone: string;
  teams: TeamId[];
  active: boolean;
  started_on: string | null;
  joined: boolean;
  away_until: string | null;
}

export interface Task {
  id: number;
  title: string;
  details: string;
  kind: keyof typeof TASK_KINDS;
  team: TeamId;
  project_id: number | null;
  ticket_id: number | null;
  assignee_id: number | null;
  creator_id: number;
  status: TaskStatus;
  priority: Priority;
  due_date: string | null;
  created_at: Date;
}
export type TaskRow = Task & { project_title: string | null; assignee: string | null };

export interface Ticket {
  id: number;
  subject: string;
  details: string;
  client_id: number | null;
  project_id: number | null;
  priority: Priority;
  status: TicketStatus;
  assignee_id: number | null;
  creator_id: number;
  created_at: Date;
}
export type TicketRow = Ticket & { client_name: string | null; project_title: string | null; assignee: string | null };

export interface Note {
  id: number;
  body: string;
  author: string | null;
  created_at: Date;
}

export interface TimeEntry {
  id: number;
  user_id: number;
  project_id: number | null;
  minutes: number;
  worked_on: string;
  note: string;
}

export interface MarketingItem {
  id: number;
  title: string;
  channel: string;
  details: string;
  link: string;
  status: keyof typeof MARKETING_STATUSES;
  publish_on: string | null;
  owner_id: number | null;
}

export interface Expense {
  id: number;
  user_id: number;
  title: string;
  category: string;
  amount_minor: number;
  spent_on: string;
  project_id: number | null;
  receipt_url: string;
  status: keyof typeof EXPENSE_STATUSES;
  paid_on: string | null;
}

export interface LeaveRequest {
  id: number;
  user_id: number;
  kind: string;
  starts_on: string;
  ends_on: string;
  reason: string;
  status: keyof typeof LEAVE_STATUSES;
}

export interface Opening {
  id: number;
  title: string;
  team: TeamId;
  location: string;
  kind: string;
  description: string;
  status: keyof typeof OPENING_STATUSES;
}

export interface Candidate {
  id: number;
  opening_id: number;
  name: string;
  email: string;
  phone: string;
  link: string;
  notes: string;
  stage: keyof typeof CANDIDATE_STAGES;
}

export interface HandbookPage {
  id: number;
  title: string;
  team: TeamId | null;
  body: string;
  author_id: number;
  updated_at: Date;
}
