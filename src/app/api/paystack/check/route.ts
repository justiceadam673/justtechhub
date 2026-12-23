import { hasDatabase } from "@/lib/db";
import { refresh } from "@/lib/forms";
import { payMode, settleUnfinished } from "@/lib/paystack";

/**
 * Vercel calls this every hour (see vercel.json), so payments are recorded even without Paystack's messages.
 * Anyone may call it: it only asks Paystack about our own unfinished payments, at most once a minute, and tells the caller nothing.
 */
export async function POST() {
  if (payMode() !== "off" && hasDatabase() && (await settleUnfinished())) refresh();
  return new Response("OK");
}
