import type { PlanId } from "./plans";
import type { Package } from "./types";

export const AGREEMENT_STATUSES = {
  sent: "Waiting for the client",
  signed: "Signed, waiting for you",
  accepted: "Agreed by both",
  withdrawn: "Withdrawn",
} as const;
export type AgreementStatus = keyof typeof AGREEMENT_STATUSES;

export interface Agreement {
  id: number;
  token: string;
  lead_id: number | null;
  package_id: number | null;
  project_id: number | null;
  status: AgreementStatus;
  title: string;
  scope: string;
  /** What the client pays, after the discount. */
  price_minor: number;
  discount_minor: number;
  currency: string;
  plan: PlanId;
  delivery: string;
  terms: string;
  company_name: string;
  client_name: string;
  client_business: string;
  client_email: string;
  client_phone: string;
  client_address: string;
  signature_name: string;
  signature_drawing: string;
  signed_at: Date | null;
  signed_ip: string;
  signed_device: string;
  accepted_name: string;
  accepted_at: Date | null;
  created_at: Date;
}

/**
 * A first draft for the owner to read and change. No agreement goes out until they have saved their own version,
 * because these words bind the company.
 */
export const DRAFT_TERMS = `## Starting
Work starts when the first payment has arrived in full. The delivery time above counts from the day we have that payment and everything we need from you.

## What we need from you
You give us the words, pictures and access the work needs, and answer within 3 working days. If we have to wait more than 14 days, we agree a new delivery date.

## Design changes
Two rounds of design changes are included. Each extra round is charged at our listed price.

## Extra work
Only what is listed above is part of this agreement. Anything else goes on a list for later. If you want it sooner, we charge ₦35,000 an hour or agree a fixed price in writing first.

## Payments
Each payment is due at the point shown above. The website goes live only after the last payment has arrived. If a payment is late, we may pause the work until it does.

## Tax and other costs
Prices don’t include VAT. Where VAT applies, it is added at the rate in force. Web address, hosting, email, licences, AI usage, payment fees and adverts are charged by other companies and paid by you.

## Ownership
The final design, code and content are yours when the last payment has arrived. Your web address and hosting are in your name. Tools made by others keep their own licences.

## Showing the work
We may show the finished work in our portfolio, unless you ask us in writing not to.

## Private information
Neither of us shares the other’s private business information, during the work or after it.

## Fixing faults
If something we built doesn’t work as described above, tell us within 30 days of launch and we fix it free.

## Stopping early
Either of us may stop the project in writing. You pay for the work done up to that day, and we return anything you have paid beyond that.

## Disagreements
We first try to settle any disagreement by talking. This agreement follows the laws of the Federal Republic of Nigeria.`;

export const packageScope = (p: Package) =>
  [p.tagline, p.features.split("\n").map((f) => f.trim()).filter(Boolean).map((f) => `- ${f}`).join("\n")].filter(Boolean).join("\n\n");

/** The size of the box a signature is drawn in. */
export const PAD = { width: 600, height: 180 };
/** Strokes only, as whole numbers, so a stored drawing can never hold anything else. */
export const DRAWING = /^(?:M\d{1,3} \d{1,3}(?:L\d{1,3} \d{1,3})*)*$/;
