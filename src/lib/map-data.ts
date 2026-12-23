/** Picks towns and businesses out of open map data. Kept free of server code so that it can be tested on its own. */

/** Each kind lists the Overture categories it covers, at any level of a business's category path. */
export const KINDS = {
  shops: { label: "Shops", categories: ["shopping"] },
  food: { label: "Restaurants and bars", categories: ["food_and_drink"] },
  hotels: { label: "Hotels and guest houses", categories: ["lodging"] },
  schools: { label: "Schools and colleges", categories: ["education"] },
  health: { label: "Clinics and pharmacies", categories: ["health_care", "pharmacy_and_drug_store"] },
  beauty: { label: "Salons and spas", categories: ["personal_or_beauty_service", "spa", "personal_care_and_beauty_store"] },
  offices: {
    label: "Offices and agencies",
    categories: [
      "professional_service",
      "real_estate_service",
      "legal_service",
      "financial_service",
      "travel_service",
      "corporate_or_business_office",
    ],
  },
  leisure: { label: "Gyms, venues and events", categories: ["sport_or_fitness_facility", "event_or_party_service", "music_venue"] },
  building: { label: "Builders and home services", categories: ["home_service", "building_or_construction_service"] },
  cars: { label: "Car dealers and mechanics", categories: ["vehicle_dealer", "vehicle_service", "vehicle_rental_service"] },
  worship: { label: "Churches and mosques", categories: ["religious_organization", "place_of_worship"] },
} as const satisfies Record<string, { label: string; categories: readonly string[] }>;

export type KindId = keyof typeof KINDS;

export interface Point {
  lat: number;
  lon: number;
}

/* ------------------------------------------------------------------ towns */

/** Biggest first. When several places share a name, the biggest wins. */
export const TOWN_SIZES = ["city", "town", "area", "place", "district", "state", "village"] as const;

export interface Town extends Point {
  name: string;
  state: string;
  size: (typeof TOWN_SIZES)[number];
}

export const readTowns = (file: string): Town[] =>
  file
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, state, size, lat, lon] = line.split("\t");
      return { name, state, size: size as Town["size"], lat: Number(lat), lon: Number(lon) };
    });

export const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export const townLabel = (town: Town) => (town.state && town.state !== town.name ? `${town.name}, ${town.state}` : town.name);

/** Best match first, then other places that could be meant. "Yola, Adamawa" asks for the Yola in that state. */
export function matchTowns(towns: Town[], typed: string): Town[] {
  const [name = "", ...rest] = typed.split(",").map(plain);
  const state = rest.join(" ").trim();
  if (!name) return [];
  const score = (town: Town) => {
    const own = plain(town.name);
    if (own !== name && !(name.length > 2 && own.startsWith(`${name} `))) return -1;
    return (own === name ? 100 : 0) + TOWN_SIZES.length - TOWN_SIZES.indexOf(town.size);
  };
  const seen = new Set<string>();
  return towns
    .filter((town) => !state || plain(town.state).startsWith(state))
    .map((town) => ({ town, score: score(town) }))
    .filter((m) => m.score >= 0)
    .sort((a, b) => b.score - a.score || a.town.name.length - b.town.name.length)
    .map((m) => m.town)
    .filter((town) => {
      const label = townLabel(town);
      return !seen.has(label) && seen.add(label);
    });
}

/* ------------------------------------------------------------- businesses */

/** The parts of an Overture place that are read. */
export interface MapPlace {
  id: string;
  confidence: number | null;
  websites: string[] | null;
  emails: string[] | null;
  socials: string[] | null;
  phones: string[] | null;
  brand: { wikidata: string | null; names: { primary: string | null } | null } | null;
  addresses: { freeform: string | null; locality: string | null }[] | null;
  names: { primary: string | null } | null;
  operating_status: string | null;
  taxonomy: { primary: string | null; hierarchy: string[] | null } | null;
  bbox: { xmin: number; ymin: number };
}

export interface Business {
  ref: string;
  name: string;
  kind: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  social: string;
}

export interface Found {
  total: number;
  withoutWebsite: number;
  reachable: number;
  businesses: Business[];
}

/** Below this, Overture itself doubts that the place exists. */
const MIN_CONFIDENCE = 0.5;
const KEEP_WITHOUT_WEBSITE = 300;
const KEEP_WITH_WEBSITE = 100;

/** A page on one of these isn't a website of the business's own. */
const SOCIAL = /^(?:https?:\/\/)?(?:[\w-]+\.)*(?:facebook|fb|instagram|twitter|x|tiktok|youtube|linkedin|linktr|wa|whatsapp)\.(?:com|me|ee)(?:[/?#:]|$)/i;

export function distanceKm(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** The square around a point that holds everything within the distance. */
export function boxAround(at: Point, km: number) {
  const lat = km / 110.5;
  const lon = lat / Math.cos((at.lat * Math.PI) / 180);
  return { west: at.lon - lon, east: at.lon + lon, south: at.lat - lat, north: at.lat + lat };
}

const webLink = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

/** Best prospects first: no website, then reachable, then the surest entries. Branches of big brands are left out. */
export function readBusinesses(places: MapPlace[], kind: KindId, at: Point, km: number): Found {
  const wanted = new Set<string>(KINDS[kind].categories);
  const seen = new Set<string>();
  const list = places
    .filter(
      (p) =>
        (p.confidence ?? 0) >= MIN_CONFIDENCE &&
        !p.operating_status?.includes("closed") &&
        !p.brand?.wikidata &&
        !p.brand?.names?.primary &&
        p.taxonomy?.hierarchy?.some((c) => wanted.has(c)) &&
        distanceKm(at, { lat: p.bbox.ymin, lon: p.bbox.xmin }) <= km,
    )
    .sort((a, b) => b.confidence! - a.confidence!)
    .flatMap((p): Business[] => {
      const name = p.names?.primary?.trim();
      const phone = p.phones?.[0] ?? "";
      const same = `${plain(name ?? "")}|${phone}`;
      if (!name || seen.has(same)) return [];
      seen.add(same);
      const sites = p.websites ?? [];
      const social = p.socials?.[0] ?? sites.find((s) => SOCIAL.test(s));
      const address = p.addresses?.[0];
      return [
        {
          ref: `overture/${p.id}`,
          name,
          kind: (p.taxonomy?.primary ?? "").replaceAll("_", " "),
          address: [address?.freeform, address?.locality].filter(Boolean).join(", "),
          phone,
          email: p.emails?.[0] ?? "",
          website: sites.find((s) => !SOCIAL.test(s)) ?? "",
          social: social ? webLink(social) : "",
        },
      ];
    });
  // Sorting keeps the order of equals, so the surest entries stay first within each group.
  const reachableFirst = (all: Business[]) => all.sort((a, b) => Number(!(a.phone || a.email)) - Number(!(b.phone || b.email)));
  const without = reachableFirst(list.filter((b) => !b.website));
  const withSite = reachableFirst(list.filter((b) => b.website));
  return {
    total: list.length,
    withoutWebsite: without.length,
    reachable: without.filter((b) => b.phone || b.email).length,
    businesses: [...without.slice(0, KEEP_WITHOUT_WEBSITE), ...withSite.slice(0, KEEP_WITH_WEBSITE)],
  };
}
