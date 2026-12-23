import assert from "node:assert/strict";
import { test } from "node:test";
import { DRAWING, isFixedPrice, packageScope } from "../src/lib/agreements.ts";

const base = {
  id: 1,
  name: "Shop",
  tagline: "An online shop.",
  price_minor: 50_000_000,
  price_from: false,
  features: "Basket\n\n Checkout ",
  delivery: "",
  published: true,
  is_placeholder: false,
  sort: 1,
};

test("only a confirmed, exact price goes straight to signing", () => {
  assert.equal(isFixedPrice(base), true);
  assert.equal(isFixedPrice({ ...base, price_from: true }), false);
  assert.equal(isFixedPrice({ ...base, is_placeholder: true }), false);
  assert.equal(isFixedPrice({ ...base, price_minor: null }), false);
  assert.equal(isFixedPrice({ ...base, price_minor: 0 }), false);
});

test("a package's features become the list of what will be built", () => {
  assert.equal(packageScope(base), "An online shop.\n\n- Basket\n- Checkout");
});

test("a drawn signature can only hold strokes", () => {
  assert.ok(DRAWING.test(""));
  assert.ok(DRAWING.test("M10 20L30 40L31 41M5 5L5 5"));
  for (const bad of ["L10 20", 'M1 1"/><script>', "M1.5 2", "M1 1 L2 2", "url(#x)"]) assert.ok(!DRAWING.test(bad), bad);
});
