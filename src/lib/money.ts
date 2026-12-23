export const CURRENCIES = ["NGN", "USD", "GBP", "EUR", "GHS", "KES", "ZAR"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Money is stored as whole minor units (kobo, cents) so that instalments always add up exactly. */
export function formatMoney(minor: number, currency: string): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

/** A naira amount in whole dollars, or nothing when there is no rate or the company works in another currency. */
export function inDollars(minor: number, { currency, usd_rate }: { currency: string; usd_rate: string }): string {
  const rate = Number(usd_rate);
  return currency === "NGN" && rate > 0 ? formatMoney(Math.round(minor / 100 / rate) * 100, "USD") : "";
}

/** Reads "1,500,000.50" as minor units. Returns null for anything that isn't a plain positive amount. */
export function parseMoney(input: string): number | null {
  const clean = input.replace(/[,\s]/g, "");
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, fraction = ""] = clean.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export const moneyInput = (minor: number | null | undefined) =>
  minor == null ? "" : minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
