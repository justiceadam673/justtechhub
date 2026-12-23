import { hasDatabase } from "@/lib/db";
import { refresh } from "@/lib/forms";
import { payMode, settleUnfinished } from "@/lib/paystack";

/**
 * Vercel calls this every hour (see vercel.json), so payments are recorded even without Paystack's messages.
 * Anyone may call it: it only asks Paystack about our own unfinished payments, at most once a minute, and tells the caller nothing.
 */
export async function POST(request: Request) {
  const ready = payMode() !== "off" && hasDatabase();
  if (ready && (await settleUnfinished())) refresh();
  // Vercel's logs only list requests that print something, so this line is how we see that the schedule runs.
  console.info(`Payment check ${ready ? "ran" : "skipped"} for ${request.headers.get("user-agent")?.slice(0, 80) ?? "unknown"}`);
  return new Response("OK");
}
