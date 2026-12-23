import type { PriceItem } from "./price-list";
import { type Answers, FEATURES, type Feature, NEEDS, STORE_FEATURES } from "./project-form.ts";
import type { Package } from "./types";

/** Price list items a package already contains, once each. */
const INCLUDED: Record<string, readonly string[]> = {
  P1: ["S1"],
  P3: ["F4", "F8", "S1"],
  P4: ["F4", "D3", "S8"],
  P5: ["I1"],
};

const RUSH_PERCENT = 30;
export const UPFRONT_PERCENT = 5;
/** A client can ask for a discount once their price is above this: ₦1,000,000. */
export const DISCOUNT_FROM_MINOR = 100_000_000;

export interface QuoteLine {
  code: string;
  name: string;
  detail: string;
  quantity: number;
  /** Zero when the package already contains it. */
  amount_minor: number;
}

export interface Quote {
  package_name: string;
  /** True when the client left the choice to us, so the package is our guess. */
  guessed: boolean;
  delivery: string;
  lines: QuoteLine[];
  rush_minor: number;
  /** Everything above added up, before any discount. */
  price_minor: number;
  upfront_minor: number;
  total_minor: number;
  /** True when a part has only a starting price. */
  from: boolean;
  care: { name: string; amount_minor: number } | null;
}

const percent = (amount: number, share: number) => Math.round((amount * share) / 100);

/** The package the client chose, or the likeliest one if they weren't sure. */
export function pickPackage(answers: Pick<Answers, "package" | "income">, packages: Package[]) {
  const chosen = packages.find((p) => p.id === answers.package);
  const likely = answers.income.includes("products") ? "P5" : "P2";
  return { item: chosen ?? packages.find((p) => p.code === likely) ?? packages[0], guessed: !chosen };
}

const quantityOf = (feature: Feature, answers: Pick<Answers, "counts">) =>
  feature.count ? Math.min(feature.count.max, Math.max(1, Math.trunc(answers.counts[feature.id] ?? 1))) : 1;

function charge(code: string, quantity: number, prices: PriceItem[], packageCode: string | null): QuoteLine | null {
  const item = prices.find((p) => p.code === code);
  if (!item) return null;
  const free = INCLUDED[packageCode ?? ""]?.includes(code) ? 1 : 0;
  return { code, name: item.name, detail: item.detail, quantity, amount_minor: item.price_minor * Math.max(0, quantity - free) };
}

/** What one feature adds to the price, so the client sees it before choosing. */
export const featurePrice = (feature: Feature, answers: Pick<Answers, "counts">, prices: PriceItem[], packageCode: string | null) =>
  feature.codes.reduce((sum, code, i) => sum + (charge(code, i ? 1 : quantityOf(feature, answers), prices, packageCode)?.amount_minor ?? 0), 0);

export function buildQuote(answers: Answers, packages: Package[], prices: PriceItem[]): Quote {
  const { item: base, guessed } = pickPackage(answers, packages);
  const wanted = new Map<string, number>();
  const add = (code: string, quantity = 1) => wanted.set(code, Math.max(quantity, wanted.get(code) ?? 0));

  for (const feature of FEATURES) {
    if (!answers.features.includes(feature.id)) continue;
    // Chosen for a store, then the client went back and changed what we build.
    if (base?.code !== "P5" && STORE_FEATURES.includes(feature)) continue;
    feature.codes.forEach((code, i) => add(code, i ? 1 : quantityOf(feature, answers)));
  }
  for (const need of NEEDS) {
    if (answers.needs[need.id] !== "make") continue;
    need.codes.forEach((code) => add(code, code === "C1" ? Math.min(20, Math.max(1, Math.trunc(answers.word_pages))) : 1));
  }

  const lines: QuoteLine[] = [];
  if (base)
    lines.push({
      code: base.code ?? "",
      name: base.name,
      detail: base.features.split("\n").filter(Boolean).join(", "),
      quantity: 1,
      amount_minor: base.price_minor ?? 0,
    });
  for (const [code, quantity] of wanted) {
    const line = charge(code, quantity, prices, base?.code ?? null);
    if (line) lines.push(line);
  }

  const parts = lines.reduce((sum, l) => sum + l.amount_minor, 0);
  const rush_minor = answers.rush ? percent(parts, RUSH_PERCENT) : 0;
  const price_minor = parts + rush_minor;
  const upfront_minor = answers.plan === "full" ? percent(price_minor, UPFRONT_PERCENT) : 0;
  const care = prices.find((p) => p.grp === "care" && p.code === answers.care);
  return {
    package_name: base?.name ?? "",
    guessed,
    delivery: base?.delivery ?? "",
    lines,
    rush_minor,
    price_minor,
    upfront_minor,
    total_minor: price_minor - upfront_minor,
    from: !base || base.price_from || base.price_minor === null || prices.some((p) => p.price_from && wanted.has(p.code)),
    care: care ? { name: care.name, amount_minor: care.price_minor } : null,
  };
}

/** The quote as the list of work an agreement starts from. */
export const quoteScope = (quote: Quote) =>
  quote.lines
    .map((l) => `- ${l.name}${l.quantity > 1 ? ` × ${l.quantity}` : ""}${l.detail ? `: ${l.detail.replace(/\.$/, "")}` : ""}`)
    .join("\n");
