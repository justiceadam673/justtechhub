import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { type KindId, type MapPlace, matchTowns, readBusinesses, readTowns, type Town, townLabel } from "../src/lib/map-data.ts";
import { contactSearch, firstMessage, whatsappNumber } from "../src/lib/outreach.ts";

const town = (name: string, state: string, size: Town["size"]): Town => ({ name, state, size, lat: 0, lon: 0 });

test("the biggest place of a name wins, and the others are offered", () => {
  const towns = [town("Yola", "Kebbi", "village"), town("Yola", "Adamawa", "city"), town("Yola South", "Adamawa", "district")];
  assert.deepEqual(matchTowns(towns, " yola ").map(townLabel), ["Yola, Adamawa", "Yola, Kebbi", "Yola South, Adamawa"]);
  assert.deepEqual(matchTowns(towns, "Yola, kebbi").map(townLabel), ["Yola, Kebbi"]);
  assert.deepEqual(matchTowns(towns, "Yol"), []);
  assert.deepEqual(matchTowns(towns, " , "), []);
});

test("towns people search for are in the town files", () => {
  const nigeria = readTowns(readFileSync("data/towns/NG.tsv", "utf8"));
  const found = ["ikeja", "Lekki", "Lagos", "Kano", "Port-Harcourt", "Wuse"].map((name) => townLabel(matchTowns(nigeria, name)[0]));
  assert.deepEqual(found, [
    "Ikeja, Lagos",
    "Lekki Phase I, Lagos",
    "Lagos",
    "Kano",
    "Port Harcourt, Rivers",
    "Wuse, Federal Capital Territory",
  ]);
});

const place = (id: string, more: Partial<MapPlace> = {}): MapPlace => ({
  id,
  confidence: 0.8,
  websites: null,
  emails: null,
  socials: null,
  phones: null,
  brand: null,
  addresses: null,
  names: { primary: id },
  operating_status: null,
  taxonomy: { primary: "shoe_store", hierarchy: ["shopping", "shoe_store"] },
  bbox: { xmin: 3.35, ymin: 6.6 },
  ...more,
});
const search = (places: MapPlace[], kind: KindId = "shops") => readBusinesses(places, kind, { lat: 6.6, lon: 3.35 }, 5);

test("businesses with no website and a contact come first", () => {
  const found = search([
    place("Has Site", { websites: ["https://example.com"], phones: ["1"] }),
    place("No Contact"),
    place("Best", { phones: ["+234 1"] }),
    place("Only Facebook", { websites: ["https://www.facebook.com/shop"], emails: ["a@b.c"], confidence: 0.7 }),
  ]);
  assert.deepEqual(found.businesses.map((b) => b.name), ["Best", "Only Facebook", "No Contact", "Has Site"]);
  assert.equal(found.businesses[1].social, "https://www.facebook.com/shop");
  assert.deepEqual([found.total, found.withoutWebsite, found.reachable], [4, 3, 2]);
  assert.equal(found.businesses[0].ref, "overture/Best");
});

test("a site whose name only ends like a social one is still a website", () => {
  assert.equal(search([place("A", { websites: ["https://notfacebook.com"] })]).withoutWebsite, 0);
});

test("brands, closed, doubtful, distant, unnamed and repeated places are left out", () => {
  const found = search([
    place("Keep"),
    place("Chain", { brand: { wikidata: null, names: { primary: "Chain" } } }),
    place("Closed", { operating_status: "permanently_closed" }),
    place("Doubtful", { confidence: 0.3 }),
    place("Far", { bbox: { xmin: 3.35, ymin: 6.7 } }),
    place("Unnamed", { names: null }),
    place("Other kind", { taxonomy: { primary: "hotel", hierarchy: ["lodging", "hotel"] } }),
    place("Again", { names: { primary: "KEEP" } }),
  ]);
  assert.deepEqual(found.businesses.map((b) => b.name), ["Keep"]);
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
