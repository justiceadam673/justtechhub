import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { type Charge, isCheckout, isFromPaystack, judge, keyMode, onlineMethod } from "../src/lib/paystack-rules.ts";

const asked = { reference: "JTH-1-1-a", amount_minor: 50_000_00, currency: "NGN", test: false };
const charge = (changes: Partial<Charge> = {}): Charge => ({
  status: "success",
  reference: "JTH-1-1-a",
  domain: "live",
  amount: 50_000_00,
  currency: "NGN",
  ...changes,
});

test("the key decides between test and live, and anything else is off", () => {
  assert.equal(keyMode("sk_test_abc123"), "test");
  assert.equal(keyMode(" sk_live_abc123\n"), "live");
  assert.equal(keyMode("rk_live_abc123"), "live");
  for (const key of [undefined, "", "pk_live_abc123", "sk_abc123", "hello"]) assert.equal(keyMode(key), "off");
});

test("only the full amount, in the right currency, counts as paid", () => {
  assert.equal(judge(charge(), asked), "paid");
  assert.equal(judge(charge({ amount: 50_800_00 }), asked), "paid");
  assert.equal(judge(charge({ amount: 49_999_99 }), asked), "wrong");
  assert.equal(judge(charge({ currency: "GHS" }), asked), "wrong");
});

test("an unfinished, failed, foreign or test payment never counts as real money", () => {
  for (const status of ["abandoned", "ongoing", "pending", "processing", "queued", "reversed"]) assert.equal(judge(charge({ status }), asked), "waiting");
  assert.equal(judge(charge({ status: "failed" }), asked), "failed");
  assert.equal(judge(charge({ reference: "JTH-2-1-b" }), asked), "waiting");
  assert.equal(judge(charge({ domain: "test" }), asked), "waiting");
  assert.equal(judge(charge(), { ...asked, test: true }), "waiting");
});

test("messages count only with a signature made from our own secret", () => {
  const body = '{"event":"charge.success"}';
  const sign = (key: string, text: string) => createHmac("sha512", key).update(text).digest("hex");
  const keys = { signing: "whsec_x", secret: "sk_live_x" };
  const now = 1_800_000_000_000;
  const current = (t: number, key = "whsec_x") => `t=${t},v1=whk_old:${"0".repeat(128)},v1=whk_1:${sign(key, `${t}.${body}`)}`;
  const t = now / 1000;

  assert.ok(isFromPaystack(body, { current: current(t), older: null }, keys, now));
  assert.ok(!isFromPaystack(`${body} `, { current: current(t), older: null }, keys, now));
  assert.ok(!isFromPaystack(body, { current: current(t - 301), older: null }, keys, now));
  assert.ok(!isFromPaystack(body, { current: current(t, "whsec_y"), older: null }, keys, now));

  assert.ok(isFromPaystack(body, { current: null, older: sign("sk_live_x", body) }, keys, now));
  assert.ok(isFromPaystack(body, { current: current(t), older: sign("sk_live_x", body) }, { secret: "sk_live_x" }, now));
  assert.ok(!isFromPaystack(body, { current: null, older: sign("sk_live_y", body) }, keys, now));
  assert.ok(!isFromPaystack(body, { current: null, older: null }, keys, now));
  assert.ok(!isFromPaystack(body, { current: null, older: sign("", body) }, {}, now));
});

test("a client is only ever sent to Paystack's own pages", () => {
  assert.ok(isCheckout("https://checkout.paystack.com/abc"));
  for (const url of ["http://checkout.paystack.com/abc", "https://paystack.com.bad.test/", "https://badpaystack.com/", "javascript:alert(1)", undefined])
    assert.ok(!isCheckout(url));
});

test("how a client paid reads as words", () => {
  assert.equal(onlineMethod("bank_transfer"), "Online, by bank transfer");
  assert.equal(onlineMethod("something_new"), "Online");
});
