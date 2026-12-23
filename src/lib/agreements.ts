import type { Package } from "./types";
import type { PlanId } from "./plans";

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
  price_minor: number;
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
Work starts when the first payment has arrived in full. If a delivery time is given above, it counts from that day.

## What we need from you
You give us the words, pictures, access and answers the work needs. If we have to wait for them, the delivery time moves by the same number of days.

## Changes
What will be built is listed above. If you want something more or something different, we agree the extra price and time in writing before we do it.

## Payments
The first payment is due before work begins and the last when the work is done. If there is a payment between them, it is due when we show you a first working version. If a payment is late, we may pause the work until it arrives.

## Ownership
The finished work becomes yours when the last payment has arrived. Tools and code made by others keep their own licences.

## Showing the work
We may show the finished work in our portfolio, unless you ask us in writing not to.

## Private information
Neither of us shares the other’s private business information, during the work or after it.

## Fixing faults
If something we built doesn’t work as described above, tell us within 30 days of handover and we fix it at no extra cost.

## Stopping early
Either of us may stop the project in writing. You pay for the work done up to that day, and we return anything you have paid beyond that.

## Disagreements
We first try to settle any disagreement by talking. This agreement follows the laws of the Federal Republic of Nigeria.`;

/** Only a package with one confirmed price can go straight to signing. Anything else needs a price agreed first. */
export const isFixedPrice = (p: Package): p is Package & { price_minor: number } =>
  p.price_minor !== null && p.price_minor > 0 && !p.price_from && !p.is_placeholder;

export const packageScope = (p: Package) =>
  [p.tagline, p.features.split("\n").map((f) => f.trim()).filter(Boolean).map((f) => `- ${f}`).join("\n")].filter(Boolean).join("\n\n");

/** The size of the box a signature is drawn in. */
export const PAD = { width: 600, height: 180 };
/** Strokes only, as whole numbers, so a stored drawing can never hold anything else. */
export const DRAWING = /^(?:M\d{1,3} \d{1,3}(?:L\d{1,3} \d{1,3})*)*$/;
