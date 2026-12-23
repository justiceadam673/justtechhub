import assert from "node:assert/strict";
import { test } from "node:test";
import { slugify } from "../src/lib/content-kinds.ts";
import { search } from "../src/lib/search.ts";

const entry = (title: string, text = "", more = "") => ({ kind: "Page", title, text, more, href: "/" });

test("search matches the start of every word, titles first", () => {
  const entries = [entry("About", "Our prices are public"), entry("Pricing", "Packages"), entry("Café’s menu"), entry("Other", "", "hidden prices")];
  assert.deepEqual(search(entries, "pric").map((e) => e.title), ["Pricing", "About", "Other"]);
  assert.deepEqual(search(entries, "cafes MENU").map((e) => e.title), ["Café’s menu"]);
  assert.deepEqual(search(entries, "pricing packages").map((e) => e.title), ["Pricing"]);
  assert.deepEqual(search(entries, "icing"), []);
  assert.deepEqual(search(entries, "  .*( "), []);
});

test("titles become clean addresses", () => {
  assert.equal(slugify("Why we’re paying in parts?"), "why-were-paying-in-parts");
  assert.equal(slugify("Café & Bar"), "cafe-bar");
  assert.equal(slugify("???"), "post");
  assert.ok(slugify("long word ".repeat(30)).length <= 80);
});
