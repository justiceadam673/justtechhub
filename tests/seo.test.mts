import assert from "node:assert/strict";
import { test } from "node:test";
import { slugify } from "../src/lib/content-kinds.ts";
import { PAGES, SERVICES } from "../src/lib/offer.ts";
import { STARTER_PACKAGES, STARTER_PRICES } from "../src/lib/price-list.ts";
import { SEARCH_GUIDES } from "../src/lib/search-guides.ts";
import { SERVICE_PAGES } from "../src/lib/service-pages.ts";
import { STARTER_CONTENT } from "../src/lib/site-defaults.ts";

test("every service has a page, with prices that exist and text that fits a search result", () => {
  assert.deepEqual(Object.keys(SERVICE_PAGES).sort(), SERVICES.map((s) => s.id).sort());
  const codes = new Set([...STARTER_PACKAGES, ...STARTER_PRICES].map((p) => p.code));
  for (const page of Object.values(SERVICE_PAGES)) {
    for (const code of page.prices) assert.ok(codes.has(code), code);
    assert.ok(page.title.length <= 48, page.title);
    assert.ok(page.description.length <= 160, page.description);
  }
});

test("links inside the guides lead to pages that exist", () => {
  const pages = new Set<string>([
    ...PAGES.map((p) => p.href),
    ...SERVICES.map((s) => `/services/${s.id}`),
    ...STARTER_CONTENT.filter((c) => c.kind === "guide").map((c) => `/insights/${slugify(c.title)}`),
  ]);
  const links = SEARCH_GUIDES.flatMap((g) => [...g.body.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]));
  assert.ok(links.length > 5);
  for (const link of links) assert.ok(pages.has(link), link);
});

test("the cost guide quotes the price list", () => {
  const guide = SEARCH_GUIDES[0].body;
  for (const p of STARTER_PACKAGES) assert.ok(guide.includes(`₦${(p.price_minor! / 100).toLocaleString("en-NG")}`), p.name);
});
