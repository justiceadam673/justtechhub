import "server-only";
import { randomUUID } from "node:crypto";
import { type Alert, explainFailure, writeAlert } from "./alert-email";
import { db } from "./db";
import { SITE_URL } from "./site-url";

/** Works before the company has a domain, but then only reaches the address the Resend account was opened with. */
const FROM = process.env.ALERT_FROM || "Justtechhub <onboarding@resend.dev>";

export const canSendAlerts = () => Boolean(process.env.RESEND_API_KEY);

/** Kept under names starting with "_", so getSettings() never hands them to the public website. */
const readKey = async (key: string): Promise<string> => {
  const sql = await db();
  const [row] = await sql`SELECT value FROM settings WHERE key = ${key}`;
  return row?.value ?? "";
};
const writeKey = async (key: string, value: string) => {
  const sql = await db();
  await sql`INSERT INTO settings (key, value) VALUES (${key}, ${value}) ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
};

export const getAlertAddress = async () => (await readKey("_alert_email")) || process.env.ADMIN_EMAIL?.trim() || "";
export const saveAlertAddress = (address: string) => writeKey("_alert_email", address);
/** Why the latest alert didn't go out, or nothing when it did. */
export const getAlertProblem = () => readKey("_alert_problem");

async function post(body: string, key: string): Promise<string> {
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": key },
      body,
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) return "";
    const answer = await response.json().catch(() => null);
    return explainFailure(response.status, String(answer?.message ?? ""));
  } catch {
    return "Resend couldn’t be reached.";
  }
}

/** Sends one email, trying twice, and returns what went wrong, if anything. */
export async function sendEmail(to: string, alert: Alert): Promise<string> {
  if (!canSendAlerts()) return "RESEND_API_KEY isn’t set in Vercel yet.";
  const body = JSON.stringify({ from: FROM, to, reply_to: alert.replyTo || undefined, ...writeAlert(alert, SITE_URL) });
  // The same key on both tries, so a slow first one can't turn into two emails.
  const key = randomUUID();
  return (await post(body, key)) && (await post(body, key));
}

/** Sends one alert and returns what went wrong, if anything. Never throws, because the enquiry itself is already saved. */
export async function sendAlert(alert: Alert): Promise<string> {
  if (!canSendAlerts()) return "RESEND_API_KEY isn’t set in Vercel yet.";
  try {
    const to = await getAlertAddress();
    if (!to) return "There is no address to send alerts to.";
    const problem = await sendEmail(to, alert);
    if (problem) console.error("Alert not sent:", problem);
    await writeKey("_alert_problem", problem);
    return problem;
  } catch (error) {
    console.error("Alert not sent:", error);
    return "Something went wrong. Please try again.";
  }
}
