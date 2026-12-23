import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCanvas, CANVAS_PARTS, type CanvasPart } from "../src/lib/canvas.ts";
import { MARKET_PRICES, STARTER_PACKAGES, STARTER_PRICES } from "../src/lib/price-list.ts";
import { type Answers, EMPTY_ANSWERS, FEATURES, NEEDS } from "../src/lib/project-form.ts";
import { buildQuote, quoteScope } from "../src/lib/quote.ts";

const quote = (answers: Partial<Answers>) => buildQuote({ ...EMPTY_ANSWERS, business: "Ada", ...answers }, STARTER_PACKAGES, STARTER_PRICES);
const naira = (n: number) => n * 100;

test("every feature and need has a price on the list", () => {
  const codes = STARTER_PRICES.map((p) => p.code);
  assert.equal(new Set(codes).size, codes.length);
  for (const { codes: used } of [...FEATURES, ...NEEDS]) for (const code of used) assert.ok(codes.includes(code), code);
});

test("a new database starts with the same prices an older one is moved to", () => {
  const list = [...STARTER_PACKAGES, ...STARTER_PRICES];
  for (const [code, , to] of MARKET_PRICES) assert.equal(list.find((p) => p.code === code)?.price_minor, to, code);
});

test("a package and its extras add up", () => {
  const q = quote({ package: 2, features: ["whatsapp", "book"], needs: { logo: "make", photos: "have" } });
  assert.equal(q.total_minor, naira(450_000 + 70_000 + 560_000 + 210_000 + 168_000));
  assert.equal(q.from, false);
});

test("what a package already includes is free, but only once", () => {
  assert.equal(quote({ package: 3, features: ["whatsapp", "news"] }).total_minor, naira(850_000));
  assert.equal(quote({ package: 5, features: ["pay"] }).total_minor, naira(1_500_000));
  assert.equal(quote({ package: 5, features: ["pay"], counts: { pay: 2 } }).total_minor, naira(1_600_000));
  assert.equal(quote({ package: 2, features: ["pay"], counts: { pay: 2 } }).total_minor, naira(650_000));
});

test("a part shared by two choices is charged once, and wild quantities are held to their limit", () => {
  const codes = quote({ package: 2, features: ["book", "account", "office"] }).lines.map((l) => l.code);
  assert.equal(new Set(codes).size, codes.length);
  assert.equal(quote({ package: 2, features: ["language"], counts: { language: 9999 } }).lines[1].quantity, 5);
  assert.equal(quote({ package: 2, features: ["language"], counts: { language: -3 } }).lines[1].quantity, 1);
});

test("store extras count only for a store", () => {
  assert.equal(quote({ package: 2, features: ["stock"] }).total_minor, naira(450_000));
  assert.equal(quote({ package: 5, features: ["stock"] }).total_minor, naira(1_920_000));
});

test("rushing adds 30% and paying at once takes off 5%", () => {
  assert.equal(quote({ package: 2, rush: true }).total_minor, naira(585_000));
  assert.equal(quote({ package: 2, plan: "full" }).total_minor, naira(427_500));
  assert.equal(quote({ package: 2, plan: "full", rush: true }).total_minor, naira(555_750));
});

test("monthly care is shown beside the price, never in it", () => {
  const q = quote({ package: 1, care: "M2" });
  assert.equal(q.total_minor, naira(250_000));
  assert.equal(q.care?.amount_minor, naira(90_000));
});

test("someone who isn't sure gets a guess that says so", () => {
  assert.deepEqual([quote({}).package_name, quote({}).guessed], ["Starter Website", true]);
  assert.equal(quote({ income: ["products"] }).package_name, "Online Store");
  assert.equal(quote({ package: 6 }).from, true);
});

test("the quote becomes the list of work in an agreement", () => {
  assert.match(quoteScope(quote({ package: 2, features: ["pay"], counts: { pay: 2 } })), /^- Starter Website: Up to 5 pages.*\n- Payment gateway × 2: /);
});

test("the canvas fills every part and keeps guesses apart from answers", () => {
  const canvas = buildCanvas({
    ...EMPTY_ANSWERS,
    offer: "Cakes in Lagos",
    buyers: ["Families"],
    channels: ["Instagram", "Not yet, we’re new"],
    income: ["products"],
    costs: ["Staff"],
    helpers: ["Nobody yet"],
    features: ["whatsapp", "pay"],
  });
  for (const part of Object.keys(CANVAS_PARTS) as CanvasPart[]) assert.ok(canvas[part].length, part);
  assert.deepEqual(canvas.segments, [{ text: "Families", guess: false }]);
  assert.deepEqual(canvas.channels.map((n) => n.text), ["Instagram", "The new website"]);
  assert.ok(canvas.partners.every((n) => n.text !== "Nobody yet"));
  assert.ok(canvas.partners.some((n) => n.text === "Payment companies" && n.guess));
});
