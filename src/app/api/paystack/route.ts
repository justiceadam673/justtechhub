import { hasDatabase } from "@/lib/db";
import { refresh } from "@/lib/forms";
import { payMode, readWebhook, settle } from "@/lib/paystack";

/** Paystack calls this when a payment succeeds, even if the client never comes back to the site. */
export async function POST(request: Request) {
  if (payMode() === "off" || !hasDatabase()) return new Response("Not switched on", { status: 503 });
  const message = readWebhook(await request.text(), request.headers);
  if (!message) return new Response("Bad signature", { status: 401 });
  try {
    // Unknown references are fine: the same Paystack account may be used elsewhere.
    if (message.reference && (await settle(message.reference))) refresh();
    return new Response("OK");
  } catch (error) {
    console.error("Paystack message not handled:", error);
    return new Response("Try again later", { status: 500 });
  }
}
