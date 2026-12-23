import type { NextRequest } from "next/server";
import { refresh } from "@/lib/forms";
import { getOnlinePayment, payPath, readPayPage, settle } from "@/lib/paystack";
import { withinLimit } from "@/lib/ratelimit";

/** Where Paystack sends the client afterwards. Coming here proves nothing, so we ask Paystack before showing a result. */
export async function GET(request: NextRequest, { params }: RouteContext<"/pay/[token]/return">) {
  const { token } = await params;
  const project = await readPayPage(token);
  if (!project) return new Response("Not found", { status: 404 });
  const reference = request.nextUrl.searchParams.get("reference") ?? "";
  const known = await getOnlinePayment(reference, project.id);
  if (known && (await withinLimit(`paycheck:${project.id}`, 60, 600))) {
    try {
      await settle(reference);
      refresh();
    } catch (error) {
      console.error("Payment not checked:", error); // the page says it is still being confirmed
    }
  }
  const query = known ? `?ref=${encodeURIComponent(reference)}` : "";
  return new Response(null, { status: 303, headers: { Location: payPath(token) + query } });
}
