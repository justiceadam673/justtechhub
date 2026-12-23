import "server-only";
import { db } from "./db";
import { type Business, businessQuery, cleanPlace, type KindId, type MapElement, pickPlace, placeQuery, readBusinesses } from "./map-data";

// Both are free for any project. The better-known overpass-api.de doesn't allow commercial use.
const PUBLIC_SERVERS = ["https://overpass.private.coffee/api/interpreter", "https://maps.vk.com/osm/tools/overpass/api/interpreter"];
const KEEP_DAYS = 7;
/** Leaves room inside the 60 seconds a page may take. */
const SEARCH_SECONDS = 50;

export const COUNTRIES = { NG: "Nigeria", GH: "Ghana", KE: "Kenya", ZA: "South Africa", GB: "United Kingdom" } as const;
export type CountryId = keyof typeof COUNTRIES;

interface SearchResult {
  place: string;
  found: boolean;
  businesses: Business[];
}

async function askServer(url: string, query: string, timeout: number): Promise<MapElement[]> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "justtechhub-find-clients/1.0" },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout(timeout),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`The map service answered ${response.status}`);
  const data = (await response.json()) as { elements?: MapElement[]; remark?: string };
  // Overpass reports a timeout or full memory in a remark, with a normal status and an incomplete list.
  if (data.remark?.includes("error")) throw new Error(data.remark);
  return data.elements ?? [];
}

/**
 * These servers fail now and then, often for one request only, so each is tried up to three times in turn.
 * An error page counts as a failure.
 */
async function ask(query: string, deadline: number): Promise<MapElement[]> {
  const servers = process.env.OVERPASS_URL ? [process.env.OVERPASS_URL] : PUBLIC_SERVERS;
  const failures: string[] = [];
  for (let round = 0; round < 3; round++) {
    for (const url of servers) {
      const left = deadline - Date.now();
      if (left < 1000) break;
      try {
        return await askServer(url, query, Math.min(left, 20_000));
      } catch (error) {
        failures.push(`${new URL(url).host}: ${error}`);
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 600));
  }
  throw new Error(failures.join("; "));
}

export async function readSearch(key: string): Promise<SearchResult | null> {
  const sql = await db();
  const [row] = await sql<{ result: SearchResult }[]>`
    SELECT result FROM map_searches WHERE key = ${key} AND fetched_at > now() - ${KEEP_DAYS}::int * interval '1 day'`;
  return row?.result ?? null;
}

export async function findBusinesses(country: CountryId, rawPlace: string, kind: KindId, km: number) {
  const place = cleanPlace(rawPlace);
  const key = [country, place, kind, km].join("|");
  let result = await readSearch(key);
  if (!result) {
    const deadline = Date.now() + SEARCH_SECONDS * 1000;
    const at = pickPlace(await ask(placeQuery(place, country), deadline));
    result = { place, found: at !== null, businesses: at ? readBusinesses(await ask(businessQuery(kind, at, km), deadline)) : [] };
    const sql = await db();
    await sql`DELETE FROM map_searches WHERE fetched_at < now() - ${KEEP_DAYS}::int * interval '1 day'`;
    if (result.found)
      await sql`INSERT INTO map_searches (key, result) VALUES (${key}, ${sql.json(result as never)})
        ON CONFLICT (key) DO UPDATE SET result = excluded.result, fetched_at = now()`;
  }
  return { key, ...result };
}

export async function savedRefs(): Promise<Map<string, number>> {
  const sql = await db();
  const rows = await sql<{ id: number; map_ref: string }[]>`SELECT id, map_ref FROM leads WHERE map_ref IS NOT NULL`;
  return new Map(rows.map((r) => [r.map_ref, r.id]));
}
