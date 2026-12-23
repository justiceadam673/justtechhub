"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/ActionForm";
import { currentUser } from "@/lib/auth";
import { getInstallments } from "@/lib/data";
import { read } from "@/lib/forms";
import { nextPart, openCheckout, payMode, readPayPage } from "@/lib/paystack";
import { clientIp, withinLimit } from "@/lib/ratelimit";
import { can } from "@/lib/teams";

/** Sends the client to Paystack to pay the next part. The amount comes from the database, never the browser. */
export async function payOnline(token: string, partId: number, _: ActionResult, data: FormData): Promise<ActionResult> {
  const { value, error } = read(z.object({ email: z.email("Enter your email address, so Paystack can send your receipt.").max(200) }), data);
  if (error !== undefined) return { error };
  const project = await readPayPage(token);
  if (!project || project.status === "cancelled") return { error: "This project isn’t taking payments. Please contact us." };
  if (!(await withinLimit(`pay:${await clientIp()}`, 20, 3600))) return { error: "Too many attempts. Please try again in an hour." };
  const user = payMode() === "live" ? null : await currentUser();
  const tester = user !== null && can(user, "money");
  if (payMode() !== "live" && !tester) return { error: "Online payment isn’t switched on yet." };

  const part = nextPart(await getInstallments(project.id));
  if (part?.id !== partId) return { error: "This has just changed. Reload the page to see what is left to pay." };
  const result = await openCheckout(project, part, value.email);
  if ("problem" in result)
    return { error: tester ? result.problem : "Online payment isn’t working right now. Please try again soon, or contact us to pay another way." };
  redirect(result.url);
}
