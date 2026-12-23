import "server-only";
import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { sendAlert } from "./alerts";
import { getSettings } from "./data";
import { today } from "./dates";
import { db, hasDatabase } from "./db";
import { formatMoney } from "./money";
import { type Charge, isCheckout, isFromPaystack, judge, keyMode, onlineMethod, type PayMode } from "./paystack-rules";
import { withinLimit } from "./ratelimit";
import { SITE_URL } from "./site-url";
import type { Installment, Project } from "./types";

const secret = () => process.env.PAYSTACK_SECRET_KEY?.trim();
export const payMode = (): PayMode => keyMode(secret());
export const payPath = (token: string) => `/pay/${token}`;
export const WEBHOOK_URL = `${SITE_URL}/api/paystack`;

export interface OnlinePayment {
  id: number;
  reference: string;
  project_id: number;
  installment_id: number | null;
  payment_id: number | null;
  amount_minor: number;
  currency: string;
  email: string;
  test: boolean;
  /** "extra" is money that arrived but has no instalment to go to. "sorted" is the same, once someone has dealt with it. */
  status: "pending" | "failed" | "paid" | "extra" | "sorted";
  checkout_url: string;
  method: string;
  fee_minor: number;
  created_at: Date;
}

/** Why Paystack last refused a request, for Settings. Kept under "_", so it never reaches the website. */
export async function getPayProblem(): Promise<string> {
  const sql = await db();
  const [row] = await sql`SELECT value FROM settings WHERE key = '_paystack_problem'`;
  return row?.value ?? "";
}
async function noteProblem(problem: string) {
  if (problem) console.error("Paystack:", problem);
  const sql = await db();
  await sql`INSERT INTO settings (key, value) VALUES ('_paystack_problem', ${problem}) ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
}

type Answer = { data: Record<string, unknown>; problem?: never } | { problem: string; data?: never };

async function ask(path: string, body?: object): Promise<Answer> {
  try {
    const response = await fetch(`https://api.paystack.co${path}`, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const answer = await response.json().catch(() => null);
    if (response.ok && answer?.status && answer.data) return { data: answer.data };
    if (response.status === 401) return { problem: "Paystack didn’t accept the key. Check PAYSTACK_SECRET_KEY in Vercel, then redeploy." };
    return { problem: `Paystack said: ${answer?.message || `error ${response.status}`}` };
  } catch {
    return { problem: "Paystack couldn’t be reached." };
  }
}

/** What a client's private payment link opens. */
export async function readPayPage(token: string) {
  if (!hasDatabase() || !/^[0-9a-f]{32}$/.test(token)) return undefined;
  const sql = await db();
  const [project] = await sql<(Project & { client_name: string; client_email: string; agreement_id: number | null })[]>`
    SELECT p.*, c.name AS client_name, c.email AS client_email,
      (SELECT max(id) FROM agreements WHERE project_id = p.id AND status = 'accepted') AS agreement_id
    FROM projects p JOIN clients c ON c.id = p.client_id WHERE p.pay_token = ${token}`;
  return project;
}

/** The payment a client makes next. The parts are paid in order. */
export const nextPart = (parts: Installment[]) => parts.find((p) => p.paid_minor < p.amount_minor);

export async function getOnlinePayment(reference: string, projectId: number): Promise<OnlinePayment | undefined> {
  const sql = await db();
  const [row] = await sql<OnlinePayment[]>`SELECT * FROM online_payments WHERE reference = ${reference} AND project_id = ${projectId}`;
  return row;
}

/** Everything clients did online for one project, or, without one, only the money that still needs someone's decision. */
export async function getOnlinePayments(projectId?: number) {
  const sql = await db();
  return sql<(OnlinePayment & { title: string })[]>`
    SELECT o.*, p.title FROM online_payments o JOIN projects p ON p.id = o.project_id
    WHERE ${projectId ? sql`o.project_id = ${projectId}` : sql`o.status = 'extra' AND NOT o.test`} ORDER BY o.id DESC`;
}

/** Opens a Paystack checkout for what is left of an instalment and returns its address. */
export async function openCheckout(project: Project, part: Installment, email: string): Promise<{ url: string } | { problem: string }> {
  const mode = payMode();
  if (mode === "off") return { problem: "Online payment isn’t switched on." };
  const { currency } = await getSettings();
  const amount = part.amount_minor - part.paid_minor;
  const sql = await db();

  // Someone who comes back soon gets the same checkout, because one checkout can't be paid twice.
  const [open] = await sql<OnlinePayment[]>`SELECT * FROM online_payments
    WHERE installment_id = ${part.id} AND status = 'pending' AND amount_minor = ${amount} AND currency = ${currency} AND email = ${email}
      AND test = ${mode === "test"} AND checkout_url <> '' AND created_at > now() - interval '30 minutes' ORDER BY id DESC LIMIT 1`;
  if (open) {
    const settled = await settle(open.reference);
    if (settled?.status === "pending") return { url: open.checkout_url };
    if (settled && settled.status !== "failed") return { url: `${payPath(project.pay_token)}?ref=${open.reference}` };
  }

  const reference = `JTH-${project.id}-${part.seq}-${randomUUID()}`;
  await sql`INSERT INTO online_payments ${sql({
    reference,
    project_id: project.id,
    installment_id: part.id,
    amount_minor: amount,
    currency,
    email,
    test: mode === "test",
  })}`;
  const answer = await ask("/transaction/initialize", {
    email,
    amount: String(amount),
    currency,
    reference,
    callback_url: `${SITE_URL}${payPath(project.pay_token)}/return`,
    metadata: {
      cancel_action: `${SITE_URL}${payPath(project.pay_token)}`,
      custom_fields: [
        { display_name: "Project", variable_name: "project", value: project.title },
        { display_name: "Payment", variable_name: "payment", value: part.label },
      ],
    },
  });
  const url = answer.data?.authorization_url;
  const problem = answer.problem ?? (isCheckout(url) ? "" : "Paystack sent no checkout page.");
  await noteProblem(problem);
  if (problem || !isCheckout(url)) {
    await sql`DELETE FROM online_payments WHERE reference = ${reference}`;
    return { problem };
  }
  await sql`UPDATE online_payments SET checkout_url = ${url} WHERE reference = ${reference}`;
  return { url };
}

/**
 * Asks Paystack what became of one payment and records it. This is the only way an online payment is ever recorded:
 * the client's browser and Paystack's messages only say when to ask. Safe to call any number of times.
 * Throws when Paystack can't be asked, so the caller can try again.
 */
export async function settle(reference: string): Promise<OnlinePayment | undefined> {
  const sql = await db();
  const [asked] = await sql<OnlinePayment[]>`SELECT * FROM online_payments WHERE reference = ${reference}`;
  if (!asked || (asked.status !== "pending" && asked.status !== "failed")) return asked;
  if (asked.test !== (payMode() === "test")) return asked; // made with the other set of keys, so these can't look it up
  const answer = await ask(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (answer.problem !== undefined) throw new Error(answer.problem);
  const charge = answer.data as unknown as Charge;
  const verdict = judge(charge, asked);
  if (verdict === "waiting") return asked;
  if (verdict === "failed") {
    const [row] = await sql<OnlinePayment[]>`UPDATE online_payments SET status = 'failed' WHERE id = ${asked.id} AND status = 'pending' RETURNING *`;
    return row ?? asked;
  }

  const done = await sql.begin(async (tx) => {
    // The project is locked first, as when staff record a payment, so the two can't both fill the same instalment.
    const [project] = await tx<Project[]>`SELECT * FROM projects WHERE id = ${asked.project_id} FOR UPDATE`;
    const [row] = await tx<OnlinePayment[]>`SELECT * FROM online_payments WHERE id = ${asked.id} FOR UPDATE`;
    if (row.status !== "pending" && row.status !== "failed") return { row, title: "" };
    const method = onlineMethod(charge.channel);
    let payment: number | null = null;
    if (!row.test && verdict === "paid" && row.installment_id && project.status !== "cancelled") {
      const [added] = await tx`INSERT INTO payments (installment_id, amount_minor, paid_on, method, reference)
        SELECT i.id, ${row.amount_minor}, ${today()}, ${method}, ${row.reference} FROM installments i
        WHERE i.id = ${row.installment_id}
          AND i.amount_minor - coalesce((SELECT sum(amount_minor) FROM payments WHERE installment_id = i.id), 0) >= ${row.amount_minor}
        RETURNING id`;
      payment = added?.id ?? null;
    }
    const [settled] = await tx<OnlinePayment[]>`UPDATE online_payments SET
        status = ${payment || (row.test && verdict === "paid") ? "paid" : "extra"}, payment_id = ${payment}, method = ${method},
        amount_minor = ${verdict === "paid" ? row.amount_minor : charge.amount}, currency = ${charge.currency},
        fee_minor = ${charge.fees ?? 0}, settled_at = now()
      WHERE id = ${row.id} RETURNING *`;
    return { row: settled, title: project.title };
  });
  if (done.title) after(() => announce(done.row, done.title));
  return done.row;
}

/**
 * Asks Paystack about recent tries that aren't recorded as paid, for one project or for all of them. Finds money that
 * arrived after the client closed the page, so nothing depends on Paystack's messages reaching this site.
 * Returns whether anything changed. Never throws, because it also runs while pages open.
 */
export async function settleUnfinished(projectId?: number): Promise<boolean> {
  const mode = payMode();
  if (mode === "off") return false;
  const sql = await db();
  const tries = await sql<OnlinePayment[]>`SELECT * FROM online_payments
    WHERE status IN ('pending', 'failed') AND test = ${mode === "test"} AND created_at > now() - interval '3 days'
      ${projectId ? sql`AND project_id = ${projectId}` : sql``} ORDER BY id DESC LIMIT 50`;
  if (!tries.length || !(await withinLimit(`paysweep:${projectId ?? "all"}`, 1, 60))) return false;
  let changed = false;
  for (let i = 0; i < tries.length; i += 5) {
    const results = await Promise.allSettled(tries.slice(i, i + 5).map((t) => settle(t.reference)));
    for (const [n, r] of results.entries()) {
      if (r.status === "rejected") console.error("Payment not checked:", r.reason);
      else if (r.value && r.value.status !== tries[i + n].status) changed = true;
    }
    // When Paystack can't be reached, the rest would only wait in vain.
    if (results.every((r) => r.status === "rejected")) break;
  }
  return changed;
}

/** Tells the company once, when a payment is first recorded. */
function announce(row: OnlinePayment, title: string) {
  const money = formatMoney(row.amount_minor, row.currency);
  return sendAlert({
    subject: row.test ? `Test payment of ${money} for ${title}` : `${money} paid for ${title}`,
    path: `/admin/projects/${row.project_id}`,
    button: "Open the project",
    rows: [
      ["Paid", row.method],
      ["Receipt sent to", row.email],
      ["Reference", row.reference],
    ],
    words: row.test
      ? "This was a test, so no money moved and the project still shows the payment as owed."
      : row.status === "extra"
        ? "This money doesn’t match a payment that is still owed, so it was not added to the project. Open the project to decide what to do."
        : "It’s marked as paid on the project.",
    replyTo: row.email,
  });
}

/** The reference in a message from Paystack, or nothing when the message isn't really from Paystack. */
export function readWebhook(body: string, headers: Headers): { reference: string } | null {
  const real = isFromPaystack(
    body,
    { current: headers.get("paystack-signature"), older: headers.get("x-paystack-signature") },
    { signing: process.env.PAYSTACK_WEBHOOK_SECRET?.trim(), secret: secret() },
  );
  if (!real) return null;
  try {
    const event = JSON.parse(body);
    return { reference: event?.event === "charge.success" ? String(event.data?.reference ?? "") : "" };
  } catch {
    return { reference: "" };
  }
}
