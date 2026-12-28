import type { PlanId } from "./plans";

export const STAGES = ["new", "contacted", "proposal", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = {
  new: "New",
  contacted: "In conversation",
  proposal: "Proposal sent",
  won: "Won",
  lost: "Lost",
};

export const SOURCES = ["Website", "Referral", "WhatsApp", "Social media", "Outreach", "Event", "Other"] as const;
export const METHODS = ["Bank transfer", "Card", "Cash", "Other"] as const;

export const PROJECT_STATUSES = ["awaiting_payment", "in_progress", "completed", "cancelled"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  awaiting_payment: "Waiting for first payment",
  in_progress: "In progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

export interface Package {
  id: number;
  /** Set on the packages of the pricing guide, so the estimate knows what each one includes. */
  code: string | null;
  name: string;
  tagline: string;
  price_minor: number | null;
  price_from: boolean;
  features: string;
  delivery: string;
  published: boolean;
  is_placeholder: boolean;
  sort: number;
}

export interface Lead {
  id: number;
  name: string;
  business: string;
  email: string;
  phone: string;
  source: string;
  package_id: number | null;
  problem: string;
  budget: string;
  value_minor: number | null;
  stage: Stage;
  next_follow_up: string | null;
  client_id: number | null;
  /** The map entry this lead was found through. */
  map_ref: string | null;
  /** What kind of business the map says it is, one of KINDS in map-data.ts. */
  map_kind: string | null;
  /** Whether the map lists a website for it. */
  has_website: boolean;
  /** The work they posted, when this lead was found through a post. */
  gig_title: string | null;
  /** One of GIG_KINDS in gigs.ts. */
  gig_kind: string | null;
  /** What a look at their website found, as FAULTS in site-check.ts. */
  site_faults: string[] | null;
  /** The colleague who looks after this lead. */
  owner_id: number | null;
  /** Chosen on the application form. Leads from anywhere else have neither. */
  plan: PlanId | null;
  wanted_by: string | null;
  created_at: Date;
}

export interface Client {
  id: number;
  name: string;
  business: string;
  email: string;
  phone: string;
  notes: string;
  created_at: Date;
}

export interface Project {
  id: number;
  client_id: number;
  package_id: number | null;
  title: string;
  summary: string;
  price_minor: number;
  plan: PlanId;
  status: ProjectStatus;
  deadline: string | null;
  repo_url: string;
  preview_url: string;
  live_url: string;
  /** The key to the client's private payment page. */
  pay_token: string;
  created_at: Date;
}

export interface Installment {
  id: number;
  project_id: number;
  seq: number;
  label: string;
  percent: number;
  amount_minor: number;
  due_date: string | null;
  paid_minor: number;
}

export interface Payment {
  id: number;
  installment_id: number;
  amount_minor: number;
  paid_on: string;
  method: string;
  reference: string;
}

export interface Settings {
  company_name: string;
  email: string;
  phone: string;
  whatsapp: string;
  currency: string;
  /** Shown on invoices, and to a client whose agreement has been accepted. Never on a public page. */
  bank_details: string;
  /** Empty until the owner has read and saved the terms. No agreement can go out before that. */
  agreement_terms: string;
  /** Naira for one dollar, to show dollar prices beside naira ones. Empty hides them. */
  usd_rate: string;
}
