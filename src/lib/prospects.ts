import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { countriesIn, countryName, regionName } from "./countries";
import { db } from "./db";
import {
  boxAround,
  type Business,
  inCountries,
  inState,
  isCity,
  isWanted,
  type MapPlace,
  matchTowns,
  overlaps,
  partsFor,
  plain,
  reachKm,
  readBusinesses,
  readTowns,
  type Town,
  townLabel,
  type Wanted,
  within,
} from "./map-data";
import { latestRelease, listFiles, type Part, readIndex, readParts, readRows } from "./overture";

const KEEP_DAYS = 7;
/** A new map comes out about once a month and the old one is removed some weeks later. */
const CHECK_RELEASE_HOURS = 24;
/** Leaves room inside the 60 seconds a page may take. */
const SEARCH_SECONDS = 50;
/** All of Nigeria fits in one step of this many parts. Bigger areas take more steps, the biggest cities first. */
const PARTS_PER_STEP = 24;
const KEEP_BUSINESSES = 1000;

const PLACE_COLUMNS = [
  "id",
  "confidence",
  "websites",
  "emails",
  "socials",
  "phones",
  "brand",
  "addresses",
  "names",
  "operating_status",
  "taxonomy",
  "bbox",
];

interface SearchResult {
  /** How many were found, also when only the best are kept. */
  count: number;
  businesses: Business[];
}

export interface Question extends Omit<Wanted, "isInside"> {
  /** A country code, a continent or the world. */
  region: string;
  /** A town or state. Empty for the whole region. */
  place: string;
  /** Only look for a state of that name. */
  wholeState: boolean;
  step: number;
}

export interface OtherPlace {
  label: string;
  country: string;
  place: string;
  wholeState: boolean;
}

/** Where each part of the current map is. Reading that from the map takes some seconds, so it is kept. */
async function mapParts(signal: AbortSignal): Promise<{ release: string; parts: Part[] }> {
  const sql = await db();
  const [kept] = await sql<{ release: string; parts: Part[]; fresh: boolean }[]>`
    SELECT release, parts, checked_at > now() - ${CHECK_RELEASE_HOURS}::int * interval '1 hour' AS fresh
    FROM map_index ORDER BY release DESC LIMIT 1`;
  if (kept?.fresh) return kept;

  const release = await latestRelease(signal);
  if (kept?.release === release) {
    await sql`UPDATE map_index SET checked_at = now() WHERE release = ${release}`;
    return kept;
  }
  const parts: Part[] = [];
  const files = await listFiles(release, "theme=places/type=place", signal);
  // Each index takes a lot of memory once read, so only a few are held at a time.
  for (let i = 0; i < files.length; i += 4) {
    const read = await Promise.all(files.slice(i, i + 4).map(async (file) => readParts(file, await readIndex(file, signal))));
    parts.push(...read.flat());
  }
  await sql`INSERT INTO map_index (release, parts) VALUES (${release}, ${sql.json(parts as never)})
    ON CONFLICT (release) DO UPDATE SET parts = excluded.parts, checked_at = now()`;
  await sql`DELETE FROM map_index WHERE release < ${release}`;
  return { release, parts };
}

async function readPlaces(parts: Part[], wanted: Wanted, signal: AbortSignal): Promise<MapPlace[]> {
  const files = [...Map.groupBy(parts, (part) => part.key).values()];
  const found: MapPlace[] = [];
  for (let i = 0; i < files.length; i += 4) {
    await Promise.all(
      files.slice(i, i + 4).map(async (own) => {
        const index = await readIndex(own[0], signal);
        for (let g = 0; g < own.length; g += 8) {
          const groups = own.slice(g, g + 8).map((part) => part.group);
          const rows = await readRows<MapPlace>(own[0], index, groups, PLACE_COLUMNS, signal);
          for (const row of rows) if (isWanted(row, wanted)) found.push(row);
        }
      }),
    );
  }
  return found;
}

const loadTowns = async (countries: string[]) =>
  (
    await Promise.all(
      countries.map(async (country) => {
        // A few tiny territories have no towns on the map.
        const file = await readFile(path.join(process.cwd(), "data/towns", `${country}.tsv`), "utf8").catch(() => "");
        return readTowns(file, country);
      }),
    )
  ).flat();

/** Turns what was typed into an area. Null when no place has that name. */
async function locate(question: Question) {
  const countries = countriesIn(question.region);
  if (!countries) return null;
  const across = countries.length > 1;
  const towns = await loadTowns(countries);

  if (!plain(question.place)) {
    return {
      label: regionName(question.region),
      key: question.region,
      others: [] as OtherPlace[],
      isInside: inCountries(countries),
      pick: (parts: Part[]) => partsFor(parts, across ? towns.filter(isCity) : towns),
    };
  }

  const all = matchTowns(towns, question.place.slice(0, 80), across);
  const [town, ...rest] = question.wholeState ? all.filter((t) => t.size === "state") : all;
  if (!town) return null;
  const named = (t: Town) => (across ? `${townLabel(t)}, ${countryName(t.country)}` : townLabel(t));
  const area = {
    label: named(town),
    key: [town.country, plain(named(town)), town.lat, town.lon].join("|"),
    others: (question.wholeState ? all.filter((t) => t !== town) : rest).slice(0, 5).map(
      (t): OtherPlace => ({
        label: named(t),
        country: t.country,
        place: t.size === "state" || !t.state ? t.name : `${t.name}, ${t.state}`,
        wholeState: t.size === "state",
      }),
    ),
  };
  if (town.size === "state") {
    const own = towns.filter((t) => t.country === town.country);
    const inside = own.filter((t) => t.state === town.name || t === town);
    return { ...area, isInside: inState(town, own), pick: (parts: Part[]) => partsFor(parts, inside) };
  }
  const km = reachKm(town);
  const box = boxAround(town, km);
  return { ...area, isInside: within(town, km), pick: (parts: Part[]) => parts.filter((part) => overlaps(part, box)) };
}

export async function readSearch(key: string): Promise<SearchResult | null> {
  const sql = await db();
  const [row] = await sql<{ result: SearchResult }[]>`
    SELECT result FROM map_searches WHERE key = ${key} AND fetched_at > now() - ${KEEP_DAYS}::int * interval '1 day'`;
  return row?.result ?? null;
}

/** Null when no place has that name. */
export async function findBusinesses(question: Question) {
  const area = await locate(question);
  if (!area) return null;
  const signal = AbortSignal.timeout(SEARCH_SECONDS * 1000);
  const { release, parts } = await mapParts(signal);
  const chosen = area.pick(parts);
  const steps = Math.max(1, Math.ceil(chosen.length / PARTS_PER_STEP));
  const step = Math.min(question.step, steps - 1);
  const { kind, contact, withWebsite, onlyWebsite, word } = question;
  const key = ["v4", release, area.key, kind ?? "all", contact, onlyWebsite ? "only" : withWebsite, plain(word), step].join("|");

  let result = await readSearch(key);
  if (!result) {
    const wanted: Wanted = { kind, contact, withWebsite, onlyWebsite, word, isInside: area.isInside };
    const own = chosen.slice(step * PARTS_PER_STEP, (step + 1) * PARTS_PER_STEP);
    const businesses = readBusinesses(await readPlaces(own, wanted, signal), wanted);
    result = { count: businesses.length, businesses: businesses.slice(0, KEEP_BUSINESSES) };
    const sql = await db();
    await sql`DELETE FROM map_searches WHERE fetched_at < now() - ${KEEP_DAYS}::int * interval '1 day'`;
    await sql`INSERT INTO map_searches (key, result) VALUES (${key}, ${sql.json(result as never)})
      ON CONFLICT (key) DO UPDATE SET result = excluded.result, fetched_at = now()`;
  }
  return { key, label: area.label, others: area.others, step, steps, ...result };
}

export async function savedRefs(): Promise<Map<string, number>> {
  const sql = await db();
  const rows = await sql<{ id: number; map_ref: string }[]>`SELECT id, map_ref FROM leads WHERE map_ref IS NOT NULL`;
  return new Map(rows.map((r) => [r.map_ref, r.id]));
}

/** Saves a business from a stored search as a lead, or finds the lead it already is. Null when the search is too old. */
export async function keepProspect(searchKey: string, ref: string, ownerId: number): Promise<number | null> {
  const sql = await db();
  const [known] = await sql<{ id: number }[]>`SELECT id FROM leads WHERE map_ref = ${ref}`;
  if (known) return known.id;
  const found = (await readSearch(searchKey))?.businesses.find((b) => b.ref === ref);
  if (!found) return null;
  const problem = [
    found.website ? `Has a website: ${found.website}` : "No website listed on the map.",
    [found.kind, found.address].filter(Boolean).join(", "),
    ...(found.socials ?? []),
  ]
    .filter(Boolean)
    .join("\n");
  const name = found.name.slice(0, 200);
  const [check] = found.website ? await sql<{ faults: string[] | null }[]>`SELECT faults FROM site_checks WHERE url = ${found.website}` : [];
  const [lead] = await sql<{ id: number }[]>`
    INSERT INTO leads (name, business, email, phone, source, problem, map_ref, map_kind, has_website, site_faults, owner_id)
    VALUES (${name}, ${name}, ${found.email}, ${found.phone}, 'Outreach', ${problem}, ${ref}, ${found.group}, ${found.website !== ""}, ${check?.faults ?? null}, ${ownerId})
    ON CONFLICT (map_ref) DO UPDATE SET map_ref = excluded.map_ref RETURNING id`;
  return lead.id;
}
