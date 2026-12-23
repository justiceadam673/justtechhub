/**
 * Writes data/towns, the towns that Find clients knows, from the newest Overture Maps release.
 * Run it with `node scripts/update-towns.mts`. Towns change slowly, so once a year is plenty.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { COUNTRIES, COUNTRY_BOXES, type CountryId } from "../src/lib/countries.ts";
import { TOWN_SIZES, type Town } from "../src/lib/map-data.ts";
import { latestRelease, listFiles, overlaps, readIndex, readParts, readRows } from "../src/lib/overture.ts";

interface Division {
  names: { primary: string | null } | null;
  country: string | null;
  region: string | null;
  subtype: string;
  class: string | null;
  population: number | null;
  bbox: { xmin: number; ymin: number };
}

function sizeOf(d: Division): Town["size"] | null {
  if (d.subtype === "region") return "state";
  if (d.subtype === "county") return "district";
  if (/hood$/.test(d.subtype) || d.subtype === "neighborhood") return "area";
  if (d.subtype !== "locality") return null;
  if (d.class === "city" || d.class === "town" || d.class === "village") return d.class;
  // Britain alone has 33,000 hamlets and parishes, too small to search around.
  if (d.country === "GB") return null;
  return d.class === "hamlet" ? "village" : "place";
}

const signal = AbortSignal.timeout(600_000);
const release = await latestRelease(signal);
const divisions: Division[] = [];
for (const file of await listFiles(release, "theme=divisions/type=division", signal)) {
  const index = await readIndex(file, signal);
  const groups = readParts(file, index)
    .filter((part) => Object.values(COUNTRY_BOXES).some((box) => overlaps(part, box)))
    .map((part) => part.group);
  for (let i = 0; i < groups.length; i += 8) {
    const rows = await readRows<Division>(file, index, groups.slice(i, i + 8), ["names", "country", "region", "subtype", "class", "population", "bbox"], signal);
    divisions.push(...rows.filter((d) => d.country && d.country in COUNTRIES));
  }
}

await mkdir("data/towns", { recursive: true });
for (const country of Object.keys(COUNTRIES) as CountryId[]) {
  const own = divisions.filter((d) => d.country === country);
  const states = new Map(own.filter((d) => d.subtype === "region").map((d) => [d.region, d.names?.primary ?? ""]));
  const lines = own.flatMap((d) => {
    const size = sizeOf(d);
    const name = d.names?.primary?.replace(/\s+/g, " ").trim();
    if (!size || !name) return [];
    return [{ size, line: [name, states.get(d.region) ?? "", size, d.bbox.ymin.toFixed(4), d.bbox.xmin.toFixed(4)].join("\t") }];
  });
  lines.sort((a, b) => TOWN_SIZES.indexOf(a.size) - TOWN_SIZES.indexOf(b.size) || (a.line < b.line ? -1 : 1));
  await writeFile(`data/towns/${country}.tsv`, [...new Set(lines.map((l) => l.line))].join("\n") + "\n");
  console.log(`${COUNTRIES[country]}: ${lines.length} places from release ${release}`);
}
