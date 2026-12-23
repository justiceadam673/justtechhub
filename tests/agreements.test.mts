import assert from "node:assert/strict";
import { test } from "node:test";
import { DRAWING, packageScope } from "../src/lib/agreements.ts";

const base = {
  id: 1,
  code: null,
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

test("a package's features become the list of what will be built", () => {
  assert.equal(packageScope(base), "An online shop.\n\n- Basket\n- Checkout");
});

test("a drawn signature can only hold strokes", () => {
  assert.ok(DRAWING.test(""));
  assert.ok(DRAWING.test("M10 20L30 40L31 41M5 5L5 5"));
  for (const bad of ["L10 20", 'M1 1"/><script>', "M1.5 2", "M1 1 L2 2", "url(#x)"]) assert.ok(!DRAWING.test(bad), bad);
});
