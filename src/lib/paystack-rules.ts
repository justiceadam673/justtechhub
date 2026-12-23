import { createHmac, timingSafeEqual } from "node:crypto";

export type PayMode = "off" | "test" | "live";

/** Paystack writes the mode into the key itself, such as sk_test_… or sk_live_… */
export function keyMode(key: string | undefined): PayMode {
  const mode = /^[sr]k_(test|live)_\w+$/.exec(key?.trim() ?? "")?.[1];
  return mode === "test" || mode === "live" ? mode : "off";
}

/** The currencies the company can use that Paystack also takes. */
export const PAYSTACK_CURRENCIES = ["NGN", "USD", "GHS", "KES", "ZAR"];

const same = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};
const hmac = (key: string, text: string) => createHmac("sha512", key).update(text).digest("hex");

/**
 * Whether a message really comes from Paystack. The newer header is signed with the webhook signing secret and is
 * only good for 5 minutes. The older one is signed with the secret key and is still sent beside it.
 */
export function isFromPaystack(
  body: string,
  headers: { current: string | null; older: string | null },
  keys: { signing?: string; secret?: string },
  now = Date.now(),
): boolean {
  if (headers.current && keys.signing) {
    const signing = keys.signing;
    const parts = headers.current.split(",").map((p) => p.trim());
    const time = parts.find((p) => p.startsWith("t="))?.slice(2) ?? "";
    if (!/^\d+$/.test(time) || Math.abs(now / 1000 - Number(time)) > 300) return false;
    const expected = hmac(signing, `${time}.${body}`);
    return parts.some((p) => p.startsWith("v1=") && same(p.slice(p.lastIndexOf(":") + 1), expected));
  }
  return Boolean(headers.older && keys.secret && same(headers.older, hmac(keys.secret, body)));
}

/** What Paystack says about one payment. */
export interface Charge {
  status: string;
  reference: string;
  domain: string;
  amount: number;
  currency: string;
  channel?: string | null;
  fees?: number | null;
}

/** "wrong" means money arrived, but not the money that was asked for. */
export type Verdict = "paid" | "wrong" | "failed" | "waiting";

export function judge(charge: Charge, asked: { reference: string; amount_minor: number; currency: string; test: boolean }): Verdict {
  if (charge.reference !== asked.reference || charge.domain !== (asked.test ? "test" : "live")) return "waiting";
  if (charge.status === "failed") return "failed";
  if (charge.status !== "success") return "waiting";
  // More than asked is fine: that happens when Paystack's fee is set to be added for the client.
  return charge.currency === asked.currency && charge.amount >= asked.amount_minor ? "paid" : "wrong";
}

const CHANNELS: Record<string, string> = {
  card: "by card",
  bank: "by bank",
  bank_transfer: "by bank transfer",
  ussd: "by USSD",
  apple_pay: "by Apple Pay",
};
export const onlineMethod = (channel: string | null | undefined) => ["Online", CHANNELS[channel ?? ""]].filter(Boolean).join(", ");

/** Only Paystack's own pages, so nothing else can ever be opened as our checkout. */
export function isCheckout(url: unknown): url is string {
  if (typeof url !== "string" || !URL.canParse(url)) return false;
  const { protocol, hostname } = new URL(url);
  return protocol === "https:" && hostname.endsWith(".paystack.com");
}
