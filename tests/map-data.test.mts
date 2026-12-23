import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  inCountries,
  inState,
  type MapPlace,
  matchTowns,
  networkOf,
  partsFor,
  readBusinesses,
  readTowns,
  type Town,
  townLabel,
  type Wanted,
  within,
} from "../src/lib/map-data.ts";
import { socialLookup, socialSearch, whatsappNumber } from "../src/lib/outreach.ts";

const town = (name: string, state: string, size: Town["size"], more: Partial<Town> = {}): Town => ({
  name,
  state,
  size,
  lat: 0,
  lon: 0,
  people: 0,
  local: "",
  code: "",
  country: "NG",
  ...more,
});

test("the biggest place of a name wins, and the others are offered", () => {
  const towns = [town("Yola", "Kebbi", "village"), town("Yola", "Adamawa", "city"), town("Yola South", "Adamawa", "district")];
  assert.deepEqual(matchTowns(towns, " yola ").map(townLabel), ["Yola, Adamawa", "Yola, Kebbi", "Yola South, Adamawa"]);
  assert.deepEqual(matchTowns(towns, "Yola, kebbi").map(townLabel), ["Yola, Kebbi"]);
  const states = [town("Benue", "Kogi", "town"), town("Benue", "Benue", "state")];
  assert.equal(matchTowns(states, "Benue")[0].size, "state");
  assert.deepEqual(matchTowns(towns, "Yol"), []);
  assert.deepEqual(matchTowns(towns, " , "), []);
});

test("across countries the place with the most people wins", () => {
  const towns = [town("Lagos", "Faro", "city", { people: 30_000, country: "PT" }), town("Lagos", "Lagos", "city", { people: 9_000_000 })];
  assert.equal(matchTowns(towns, "lagos", true)[0].country, "NG");
});

test("towns people search for are in the town files", () => {
  const nigeria = readTowns(readFileSync("data/towns/NG.tsv", "utf8"), "NG");
  const best = (name: string) => matchTowns(nigeria, name)[0];
  for (const [typed, name] of [["ikeja", "Ikeja"], ["Lagos", "Lagos State"], ["Kano", "Kano"], ["Port-Harcourt", "Port Harcourt"], ["Wuse", "Wuse"]])
    assert.equal(best(typed).name, name);
  assert.equal(best("Lagos, Lagos State").size, "place");
  assert.match(best("Lekki").state, /^Lagos/);
  assert.equal(matchTowns(nigeria, "Lagos").find((t) => t.size === "state")?.code, "LA");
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
const near = within({ lat: 6.6, lon: 3.35 }, 5);
const search = (places: MapPlace[], more: Partial<Wanted> = {}) =>
  readBusinesses(places, { kind: "shops", contact: "any", withWebsite: false, word: "", isInside: near, ...more });
const names = (places: MapPlace[], more?: Partial<Wanted>) => search(places, more).map((b) => b.name);
const phones = ["+234 803 123 4567"];

test("only businesses with a contact are shown, those with most contacts first", () => {
  const places = [
    place("Has Site", { websites: ["https://example.com"], phones, emails: ["a@b.c"] }),
    place("No Contact"),
    place("Phone", { phones }),
    place("Only Facebook", { websites: ["https://www.facebook.com/shop"], emails: ["a@b.c"], confidence: 0.7 }),
    place("Both", { phones, emails: ["a@b.c"], confidence: 0.6 }),
  ];
  assert.deepEqual(names(places), ["Both", "Phone", "Only Facebook"]);
  assert.deepEqual(names(places, { withWebsite: true }).at(-1), "Has Site");
  assert.deepEqual(names(places, { contact: "phone" }), ["Both", "Phone"]);
  assert.deepEqual(names(places, { contact: "email" }), ["Both", "Only Facebook"]);
  assert.deepEqual(names(places, { contact: "both" }), ["Both"]);
  assert.deepEqual(search(places)[2].socials, ["https://www.facebook.com/shop"]);
  assert.equal(search(places)[0].ref, "overture/Both");
});

test("a site whose name only ends like a social one is still a website", () => {
  assert.equal(networkOf("https://notfacebook.com"), null);
  assert.equal(networkOf("m.facebook.com/shop"), "Facebook");
  assert.equal(networkOf("https://ng.linkedin.com/company/x"), "LinkedIn");
});

test("brands, closed, doubtful, distant, unnamed and repeated places are left out", () => {
  const found = names(
    [
      place("Keep"),
      place("Chain", { brand: { wikidata: null, names: { primary: "Chain" } } }),
      place("Closed", { operating_status: "permanently_closed" }),
      place("Doubtful", { confidence: 0.3 }),
      place("Far", { bbox: { xmin: 3.35, ymin: 6.7 } }),
      place("Unnamed", { names: null }),
      place("Other kind", { taxonomy: { primary: "hotel", hierarchy: ["lodging", "hotel"] } }),
      place("Again", { names: { primary: "KEEP" } }),
    ].map((p) => ({ ...p, phones })),
  );
  assert.deepEqual(found, ["Keep"]);
});

test("every kind leaves out government places, and a word looks in names and categories", () => {
  const places = [
    place("Ade Shoes", { phones }),
    place("Town Hall", { phones, taxonomy: { primary: "town_hall", hierarchy: ["community_and_government", "town_hall"] } }),
    place("Grand", { phones, taxonomy: { primary: "hotel", hierarchy: ["lodging", "hotel"] } }),
  ];
  assert.deepEqual(names(places, { kind: null }), ["Ade Shoes", "Grand"]);
  assert.deepEqual(names(places, { kind: null, word: "Hotel" }), ["Grand"]);
});

test("a business gets the kind that fits it best", () => {
  const path = (...hierarchy: string[]) => ({ phones, taxonomy: { primary: hierarchy.at(-1)!, hierarchy } });
  const list = search([place("Glow", path("shopping", "personal_care_and_beauty_store")), place("Ade Shoes", path("shopping", "shoe_store"))]);
  assert.deepEqual(new Map(list.map((b) => [b.name, b.group])), new Map([["Glow", "beauty"], ["Ade Shoes", "shops"]]));
});

const address = (region: string | null, country: string) => [{ freeform: null, locality: null, region, country }];

test("a state holds the places that name it, and otherwise those nearest to its towns", () => {
  const lagos = town("Lagos State", "Lagos State", "state", { code: "LA" });
  const isInside = inState(lagos, [
    lagos,
    town("Ogun State", "Ogun State", "state", { code: "OG" }),
    town("Ikeja", "Lagos State", "town", { lat: 6.6, lon: 3.35 }),
    town("Ota", "Ogun State", "town", { lat: 6.7, lon: 3.23 }),
  ]);
  assert.equal(isInside(place("a", { addresses: address("NG-OG", "NG") })), false);
  assert.equal(isInside(place("b", { addresses: address("LA", "NG") })), true);
  assert.equal(isInside(place("c", { addresses: address(null, "NG") })), true);
  assert.equal(isInside(place("d", { bbox: { xmin: 3.23, ymin: 6.7 } })), false);
  assert.equal(isInside(place("e", { addresses: address(null, "BJ") })), false);
});

test("a country holds only its own places", () => {
  assert.equal(inCountries(["NG", "GH"])(place("a", { addresses: address(null, "GH") })), true);
  assert.equal(inCountries(["NG"])(place("b", { addresses: address(null, "BJ") })), false);
});

test("the parts with the biggest towns are read first, and each only once", () => {
  const box = (west: number) => ({ west, east: west + 1, south: 0, north: 1 });
  const [a, b, c] = [box(0), box(5), box(9)];
  const chosen = partsFor([a, b, c], [
    town("Small", "", "town", { lat: 0.5, lon: 0.5, people: 10 }),
    town("Big", "", "city", { lat: 0.5, lon: 5.5, people: 1000 }),
    town("Next to big", "", "town", { lat: 0.6, lon: 5.6, people: 5 }),
  ]);
  assert.deepEqual(chosen, [b, a]);
});

test("phone numbers become WhatsApp numbers", () => {
  assert.equal(whatsappNumber("0803 123 4567"), "2348031234567");
  assert.equal(whatsappNumber("+234 803 123 4567; +234 1 222"), "2348031234567");
  assert.equal(whatsappNumber("12345"), null);
});

test("social searches stay on one network", () => {
  const asked = (link: string) => new URL(link).searchParams.get("q");
  assert.equal(asked(socialLookup("LinkedIn", 'Mama "K" & Sons', "Ikeja")), 'site:linkedin.com/company "Mama K & Sons" Ikeja');
  assert.equal(asked(socialSearch("Instagram", "salon", "Lagos")), 'site:instagram.com salon "Lagos" (whatsapp OR call OR email)');
  assert.equal(asked(socialSearch("X", "salon", "")), "site:x.com salon (whatsapp OR call OR email)");
});
