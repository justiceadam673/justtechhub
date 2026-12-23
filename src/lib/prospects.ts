import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { type CountryId, COUNTRY_BOXES } from "./countries";
import { db } from "./db";
import { boxAround, type Found, type KindId, type MapPlace, matchTowns, plain, readBusinesses, readTowns, townLabel } from "./map-data";
import { latestRelease, listFiles, overlaps, type Part, readIndex, readParts, readRows } from "./overture";

const KEEP_DAYS = 7;
/** A new map comes out about once a month and the old one is removed some weeks later. */
const CHECK_RELEASE_HOURS = 24;
/** Leaves room inside the 60 seconds a page may take. */
const SEARCH_SECONDS = 50;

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

interface SearchResult extends Found {
  place: string;
}

/** Which parts of the current map cover our countries. Reading that from the map takes some seconds, so it is kept. */
async function mapParts(signal: AbortSignal): Promise<Part[]> {
  const sql = await db();
  const [kept] = await sql<{ release: string; parts: Part[]; fresh: boolean }[]>`
    SELECT release, parts, checked_at > now() - ${CHECK_RELEASE_HOURS}::int * interval '1 hour' AS fresh
    FROM map_releases ORDER BY release DESC LIMIT 1`;
  if (kept?.fresh) return kept.parts;

  const release = await latestRelease(signal);
  if (kept?.release === release) {
    await sql`UPDATE map_releases SET checked_at = now() WHERE release = ${release}`;
    return kept.parts;
  }
  const parts: Part[] = [];
  const files = await listFiles(release, "theme=places/type=place", signal);
  // Each index takes a lot of memory once read, so only a few are held at a time.
  for (let i = 0; i < files.length; i += 4) {
    const read = await Promise.all(files.slice(i, i + 4).map(async (file) => readParts(file, await readIndex(file, signal))));
    parts.push(...read.flat().filter((part) => Object.values(COUNTRY_BOXES).some((box) => overlaps(part, box))));
  }
  await sql`INSERT INTO map_releases (release, parts) VALUES (${release}, ${sql.json(parts as never)})
    ON CONFLICT (release) DO UPDATE SET parts = excluded.parts, checked_at = now()`;
  await sql`DELETE FROM map_releases WHERE release < ${release}`;
  return parts;
}

export async function readSearch(key: string): Promise<SearchResult | null> {
  const sql = await db();
  const [row] = await sql<{ result: SearchResult }[]>`
    SELECT result FROM map_searches WHERE key = ${key} AND fetched_at > now() - ${KEEP_DAYS}::int * interval '1 day'`;
  return row?.result ?? null;
}

/** Null when no town has that name. */
export async function findBusinesses(country: CountryId, typed: string, kind: KindId, km: number) {
  const towns = readTowns(await readFile(path.join(process.cwd(), "data/towns", `${country}.tsv`), "utf8"));
  const [town, ...others] = matchTowns(towns, typed.slice(0, 80));
  if (!town) return null;
  const alternatives = others.slice(0, 4).map(townLabel);
  const place = townLabel(town);
  const key = ["overture", country, plain(place), kind, km].join("|");

  let result = await readSearch(key);
  if (!result) {
    const signal = AbortSignal.timeout(SEARCH_SECONDS * 1000);
    const box = boxAround(town, km);
    const files = Map.groupBy(
      (await mapParts(signal)).filter((part) => overlaps(part, box)),
      (part) => part.key,
    );
    const rows = await Promise.all(
      [...files.values()].map(async (parts) =>
        readRows<MapPlace>(
          parts[0],
          await readIndex(parts[0], signal),
          parts.map((p) => p.group),
          PLACE_COLUMNS,
          signal,
        ),
      ),
    );
    result = { place, ...readBusinesses(rows.flat(), kind, town, km) };
    const sql = await db();
    await sql`DELETE FROM map_searches WHERE fetched_at < now() - ${KEEP_DAYS}::int * interval '1 day'`;
    await sql`INSERT INTO map_searches (key, result) VALUES (${key}, ${sql.json(result as never)})
      ON CONFLICT (key) DO UPDATE SET result = excluded.result, fetched_at = now()`;
  }
  return { key, alternatives, ...result };
}

export async function savedRefs(): Promise<Map<string, number>> {
  const sql = await db();
  const rows = await sql<{ id: number; map_ref: string }[]>`SELECT id, map_ref FROM leads WHERE map_ref IS NOT NULL`;
  return new Map(rows.map((r) => [r.map_ref, r.id]));
}
