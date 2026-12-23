import assert from "node:assert/strict";
import { test } from "node:test";
import { businessQuery, cleanPlace, pickPlace, placeQuery, readBusinesses } from "../src/lib/map-data.ts";
import { contactSearch, firstMessage, whatsappNumber } from "../src/lib/outreach.ts";

test("a typed place can't break out of the map query", () => {
  assert.equal(cleanPlace("  victoria   island "), "Victoria Island");
  const query = placeQuery(cleanPlace('Ikeja"];node(1);out;\\'), "NG");
  assert.equal(query.match(/"/g)!.length % 2, 0);
  assert.ok(!query.includes('Ikeja"]'));
});

test("the biggest place of a name wins", () => {
  const at = (place: string, lat: number) => ({ type: "node", id: lat, lat, lon: 0, tags: { place } });
  assert.deepEqual(pickPlace([at("village", 1), at("city", 2), at("suburb", 3)]), { lat: 2, lon: 0 });
  assert.equal(pickPlace([]), null);
});

test("businesses with no website and a contact come first, and big brands are left out", () => {
  const list = readBusinesses([
    { type: "node", id: 1, tags: { name: "Has Site", shop: "yes", website: "https://example.com", phone: "1" } },
    { type: "node", id: 2, tags: { name: "No Contact", shop: "yes" } },
    { type: "way", id: 3, tags: { name: "Best", shop: "yes", "contact:phone": "+234 1" } },
    { type: "node", id: 4, tags: { name: "Chain", shop: "yes", brand: "Chain" } },
    { type: "node", id: 5, tags: { shop: "yes" } },
  ]);
  assert.deepEqual(list.map((b) => b.name), ["Best", "No Contact", "Has Site"]);
  assert.equal(list[0].ref, "way/3");
});

test("each filter of a kind is searched around the place", () => {
  assert.equal(businessQuery("leisure", { lat: 6.6, lon: 3.35 }, 5).match(/around:5000,6.6,3.35/g)!.length, 2);
});

test("phone numbers become WhatsApp numbers", () => {
  assert.equal(whatsappNumber("0803 123 4567"), "2348031234567");
  assert.equal(whatsappNumber("+234 803 123 4567; +234 1 222"), "2348031234567");
  assert.equal(whatsappNumber("12345"), null);
  assert.match(firstMessage({ name: "A", business: "Shop A", source: "Outreach" }, "Justtechhub"), /Shop A/);
});

test("a contact search names the business and its town", () => {
  const query = new URL(contactSearch('Mama "K" & Sons', "Ikeja")).searchParams.get("q");
  assert.equal(query, '"Mama K & Sons" Ikeja phone number');
});
