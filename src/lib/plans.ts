export const PLANS = {
  "70_30": {
    name: "70 / 30",
    parts: [
      { percent: 70, label: "Before work begins" },
      { percent: 30, label: "When the work is done, before launch" },
    ],
  },
  "50_30_20": {
    name: "50 / 30 / 20",
    parts: [
      { percent: 50, label: "Before work begins" },
      { percent: 30, label: "When you approve the design" },
      { percent: 20, label: "When the work is done, before launch" },
    ],
  },
  full: { name: "All at once", parts: [{ percent: 100, label: "Before work begins" }] },
} as const;

export type PlanId = keyof typeof PLANS;
export const PLAN_IDS = Object.keys(PLANS) as PlanId[];
/** The plans that pay in parts. */
export const SPLIT_IDS = PLAN_IDS.filter((id) => PLANS[id].parts.length > 1);

/** Splits a price by the plan. The last part takes any rounding remainder, so the parts always equal the price. */
export function splitPrice(priceMinor: number, plan: PlanId): number[] {
  const { parts } = PLANS[plan];
  const amounts = parts.slice(0, -1).map((p) => Math.round((priceMinor * p.percent) / 100));
  return [...amounts, priceMinor - amounts.reduce((a, b) => a + b, 0)];
}

export type InstallmentState = "paid" | "overdue" | "due" | "part_paid" | "upcoming";

export function installmentState(amount: number, paid: number, dueDate: string | null, today: string): InstallmentState {
  if (paid >= amount) return "paid";
  if (dueDate && dueDate < today) return "overdue";
  if (paid > 0) return "part_paid";
  return dueDate ? "due" : "upcoming";
}
