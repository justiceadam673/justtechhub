/**
 * Writes data/towns, the places that Find clients knows, from the newest Overture Maps release.
 * Run it with `node scripts/update-towns.mts`. Places change slowly, so once a year is plenty.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import { COUNTRY_CODES } from "../src/lib/countries.ts";
import { TOWN_SIZES, type Town, writeTown } from "../src/lib/map-data.ts";
import { latestRelease, listFiles, readIndex, readRows } from "../src/lib/overture.ts";

/** Countries that also get their villages, neighbourhoods and districts. The rest get cities, towns and states. */
const IN_DETAIL = ["NG", "GH", "KE", "ZA", "GB"];

interface Division {
  names: { primary: string | null; common: Record<string, string> | { key: string; value: string }[] | null } | null;
  country: string | null;
  region: string | null;
  subtype: string;
  class: string | null;
  population: number | null;
  bbox: { xmin: number; ymin: number };
}

function sizeOf(d: Division): Town["size"] | null {
  if (d.subtype === "region") return "state";
  if (d.subtype === "locality" && (d.class === "city" || d.class === "town")) return d.class;
  if (!IN_DETAIL.includes(d.country!)) return null;
  if (d.subtype === "county") return "district";
  if (d.subtype === "macrohood" || d.subtype === "neighborhood" || d.subtype === "microhood") return "area";
  if (d.subtype !== "locality") return null;
  // Britain alone has 33,000 hamlets and parishes, too small to search around.
  if (d.country === "GB" && d.class !== "village") return null;
  return d.class === "village" || d.class === "hamlet" ? "village" : "place";
}

function english(names: Division["names"]) {
  const common = names?.common;
  const name = Array.isArray(common) ? common.find((c) => c.key === "en")?.value : common?.en;
  return (name || names?.primary || "").replace(/\s+/g, " ").trim();
}

const signal = AbortSignal.timeout(600_000);
const release = await latestRelease(signal);
const byCountry = new Map<string, { town: Town; region: string | null }[]>(COUNTRY_CODES.map((c) => [c, []]));
for (const file of await listFiles(release, "theme=divisions/type=division", signal)) {
  const index = await readIndex(file, signal);
  const groups = index.row_groups.map((_, group) => group);
  for (let i = 0; i < groups.length; i += 16) {
    const columns = ["names", "country", "region", "subtype", "class", "population", "bbox"];
    for (const d of await readRows<Division>(file, index, groups.slice(i, i + 16), columns, signal)) {
      const size = d.country && byCountry.has(d.country) && sizeOf(d);
      const name = english(d.names);
      if (!size || !name) continue;
      const local = (d.names?.primary ?? "").replace(/\s+/g, " ").trim();
      byCountry.get(d.country!)!.push({
        region: d.region,
        town: {
          name,
          state: "",
          size,
          lat: d.bbox.ymin,
          lon: d.bbox.xmin,
          people: Number(d.population ?? 0),
          local: local === name ? "" : local,
          code: size === "state" ? (d.region ?? "").replace(/^..-/, "") : "",
          country: d.country!,
        },
      });
    }
  }
}

await rm("data/towns", { recursive: true, force: true });
await mkdir("data/towns", { recursive: true });
let total = 0;
for (const [country, found] of byCountry) {
  const states = new Map(found.filter((f) => f.town.size === "state").map((f) => [f.region, f.town.name]));
  const lines = found
    .map(({ town, region }) => ({ ...town, state: states.get(region) ?? "" }))
    .sort(
      (a, b) =>
        TOWN_SIZES.indexOf(a.size) - TOWN_SIZES.indexOf(b.size) ||
        b.people - a.people ||
        (a.name < b.name ? -1 : a.name > b.name ? 1 : a.lat - b.lat || a.lon - b.lon),
    )
    .map(writeTown);
  if (!lines.length) continue;
  total += lines.length;
  await writeFile(`data/towns/${country}.tsv`, [...new Set(lines)].join("\n") + "\n");
}
console.log(`${total} places in ${byCountry.size} countries from release ${release}`);
