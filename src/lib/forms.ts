import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseMoney } from "./money";
import { TEAM_IDS, type TeamId } from "./teams";

export const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`).default("");
export const required = (label: string, max = 200) => z.string().trim().min(1, `${label} is needed.`).max(max);
export const email = z.union([z.literal(""), z.email("That email address doesn’t look right.").max(200)]).default("");
export const day = z.iso.date("Enter a valid date.");
export const optionalDay = z.union([z.literal("").transform(() => null), day]).default(null);
export const optionalId = z.union([z.literal("").transform(() => null), z.coerce.number().int().positive()]).default(null);
export const money = z.string().transform((v, ctx) => {
  const amount = parseMoney(v);
  if (amount === null || amount === 0) {
    ctx.addIssue({ code: "custom", message: "Enter an amount such as 1,500,000." });
    return z.NEVER;
  }
  return amount;
});
export const optionalMoney = z.union([z.literal("").transform(() => null), money]).default(null);
export const checkbox = z.literal("on").optional().transform(Boolean);
/** Only web addresses, so a stored link can never run code when someone clicks it. */
export const link = z
  .union([z.literal(""), z.url({ protocol: /^https?$/, error: "Links must start with https://" }).max(500)])
  .default("");
export const team = z.enum(TEAM_IDS as [TeamId, ...TeamId[]], "Choose a team.");
/** The keys of one of the label lists in staff-types.ts. */
export const keyOf = <K extends string>(labels: Record<K, string>) => z.enum(Object.keys(labels) as [K, ...K[]]);

export function read<T extends z.ZodType>(
  schema: T,
  data: FormData,
): { value: z.output<T>; error?: never } | { error: string; value?: never } {
  const parsed = schema.safeParse(Object.fromEntries(data));
  return parsed.success ? { value: parsed.data } : { error: parsed.error.issues[0].message };
}

export const refresh = () => revalidatePath("/", "layout");
