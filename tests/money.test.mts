import assert from "node:assert/strict";
import { test } from "node:test";
import { formatMoney, parseMoney } from "../src/lib/money.ts";
import { installmentState, splitPrice } from "../src/lib/plans.ts";

test("both plans split a round price as agreed", () => {
  assert.deepEqual(splitPrice(100_000_000, "70_30"), [70_000_000, 30_000_000]);
  assert.deepEqual(splitPrice(100_000_000, "50_30_20"), [50_000_000, 30_000_000, 20_000_000]);
});

test("instalments always add up to the price", () => {
  for (let price = 1; price < 3000; price++)
    for (const plan of ["70_30", "50_30_20"] as const) {
      const parts = splitPrice(price, plan);
      assert.equal(parts.reduce((a, b) => a + b), price);
      assert.ok(parts.every((p) => p >= 0));
    }
});

test("reads amounts the way people type them", () => {
  assert.equal(parseMoney("1,500,000"), 150_000_000);
  assert.equal(parseMoney("99.5"), 9950);
  for (const bad of ["", "-5", "1.234", "abc", "1e6"]) assert.equal(parseMoney(bad), null);
  assert.equal(formatMoney(150_000_000, "NGN"), "₦1,500,000");
});

test("an instalment is overdue only after its due date", () => {
  assert.equal(installmentState(100, 0, "2026-01-10", "2026-01-10"), "due");
  assert.equal(installmentState(100, 40, "2026-01-10", "2026-01-11"), "overdue");
  assert.equal(installmentState(100, 100, "2026-01-10", "2026-01-11"), "paid");
  assert.equal(installmentState(100, 0, null, "2026-01-11"), "upcoming");
});
