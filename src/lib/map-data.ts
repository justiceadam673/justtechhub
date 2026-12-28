/** Picks towns and businesses out of open map data. Kept free of server code so that it can be tested on its own. */

/**
 * Each kind lists the Overture categories it covers, at any level of a business's category path,
 * and the word to look for on social media.
 */
export const KINDS = {
  shops: { label: "Shops", social: "shop", categories: ["shopping"] },
  food: { label: "Restaurants and bars", social: "restaurant", categories: ["food_and_drink"] },
  hotels: { label: "Hotels and guest houses", social: "hotel", categories: ["lodging"] },
  schools: { label: "Schools and colleges", social: "school", categories: ["education"] },
  health: { label: "Clinics and pharmacies", social: "clinic", categories: ["health_care", "pharmacy_and_drug_store"] },
  beauty: { label: "Salons and spas", social: "salon", categories: ["personal_or_beauty_service", "spa", "personal_care_and_beauty_store"] },
  offices: {
    label: "Offices and agencies",
    social: "agency",
    categories: [
      "professional_service",
      "real_estate_service",
      "legal_service",
      "financial_service",
      "travel_service",
      "corporate_or_business_office",
    ],
  },
  leisure: { label: "Gyms, venues and events", social: "events", categories: ["sport_or_fitness_facility", "event_or_party_service", "music_venue"] },
  building: { label: "Builders and home services", social: "construction", categories: ["home_service", "building_or_construction_service"] },
  cars: { label: "Car dealers and mechanics", social: "cars", categories: ["vehicle_dealer", "vehicle_service", "vehicle_rental_service"] },
  worship: { label: "Churches and mosques", social: "church", categories: ["religious_organization", "place_of_worship"] },
} as const satisfies Record<string, { label: string; social: string; categories: readonly string[] }>;

export type KindId = keyof typeof KINDS;

/** Not businesses, so they are left out when every kind is searched. */
const NOT_BUSINESSES = ["community_and_government", "cultural_and_historic", "geographic_entities"];

export interface Point {
  lat: number;
  lon: number;
}

/* ------------------------------------------------------------------ towns */

/** When several places share a name, the first of these wins. */
export const TOWN_SIZES = ["city", "state", "town", "area", "place", "district", "village"] as const;

export interface Town extends Point {
  name: string;
  state: string;
  size: (typeof TOWN_SIZES)[number];
  people: number;
  /** The name in the local language, where that differs. */
  local: string;
  /** The short code of a state, such as LA for Lagos. */
  code: string;
  country: string;
}

export const writeTown = (t: Town) =>
  [t.name, t.state, t.size, t.lat.toFixed(4), t.lon.toFixed(4), t.people || "", t.local, t.code].join("\t").trimEnd();

export const readTowns = (file: string, country: string): Town[] =>
  file
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, state, size, lat, lon, people = "", local = "", code = ""] = line.split("\t");
      return { name, state, size: size as Town["size"], lat: Number(lat), lon: Number(lon), people: Number(people), local, code, country };
    });

export const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export const townLabel = (town: Town) =>
  town.size === "state" ? `All of ${town.name}` : town.state && town.state !== town.name ? `${town.name}, ${town.state}` : town.name;

/**
 * Best match first, then other places that could be meant. "Yola, Adamawa" asks for the Yola in that state.
 * Across several countries the place with the most people wins.
 */
export function matchTowns(towns: Town[], typed: string, across = false): Town[] {
  const [name = "", ...rest] = typed.split(",").map(plain);
  const state = rest.join(" ").trim();
  if (!name) return [];
  const matches: { town: Town; exact: boolean }[] = [];
  for (const town of towns) {
    if (state && (town.size === "state" || !plain(town.state).startsWith(state))) continue;
    const own = plain(town.name);
    const exact = own === name || (town.local !== "" && plain(town.local) === name);
    if (exact || (name.length > 2 && own.startsWith(`${name} `))) matches.push({ town, exact });
  }
  const seen = new Set<string>();
  return matches
    .sort(
      (a, b) =>
        Number(b.exact) - Number(a.exact) ||
        (across ? b.town.people - a.town.people : 0) ||
        TOWN_SIZES.indexOf(a.town.size) - TOWN_SIZES.indexOf(b.town.size) ||
        b.town.people - a.town.people ||
        a.town.name.length - b.town.name.length,
    )
    .map((m) => m.town)
    .filter((town) => {
      const label = `${townLabel(town)}|${town.country}`;
      return !seen.has(label) && seen.add(label);
    });
}

/** Some of the biggest cities, Lagos among them, aren't marked as a city on the map. */
export const isCity = (town: Town) => town.size === "city" || town.people > 100_000;

/** How far around the middle of a place its businesses reach. */
export function reachKm(town: Town) {
  if (town.people > 1_000_000) return 25;
  if (town.size === "city") return 15;
  return { town: 8, area: 4, place: 5, district: 15, village: 5, state: 0 }[town.size];
}

/** Finds the state of a point from the nearest known town. */
export function stateFinder(towns: Town[]) {
  const CELL = 0.25;
  const cells = new Map<string, Town[]>();
  const cell = (n: number) => Math.floor(n / CELL);
  for (const town of towns) {
    if (!town.state || town.size === "state") continue;
    const key = `${cell(town.lat)},${cell(town.lon)}`;
    const list = cells.get(key);
    if (list) list.push(town);
    else cells.set(key, [town]);
  }
  return (at: Point): string => {
    for (let ring = 1; ring <= 4; ring *= 2) {
      let best = "";
      let bestDistance = Infinity;
      for (let y = -ring; y <= ring; y++)
        for (let x = -ring; x <= ring; x++)
          for (const town of cells.get(`${cell(at.lat) + y},${cell(at.lon) + x}`) ?? []) {
            const d = distanceKm(at, town);
            if (d < bestDistance) [best, bestDistance] = [town.state, d];
          }
      if (best) return best;
    }
    return "";
  };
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
  addresses: { freeform: string | null; locality: string | null; region: string | null; country: string | null }[] | null;
  names: { primary: string | null } | null;
  operating_status: string | null;
  taxonomy: { primary: string | null; hierarchy: string[] | null } | null;
  bbox: { xmin: number; ymin: number };
}

export interface Business {
  ref: string;
  name: string;
  kind: string;
  /** The one of KINDS that fits it best, which decides what a sales message says. */
  group: KindId | null;
  address: string;
  phone: string;
  email: string;
  website: string;
  socials: string[];
}

/** What a business must have to be shown. */
export const CONTACTS = {
  any: "Phone, WhatsApp or email",
  phone: "Phone or WhatsApp",
  email: "Email",
  both: "Phone and email",
} as const;
export type ContactId = keyof typeof CONTACTS;

export interface Wanted {
  /** Null for every kind. */
  kind: KindId | null;
  contact: ContactId;
  /** Also show businesses that have a website. */
  withWebsite: boolean;
  /** Show only businesses that have a website. */
  onlyWebsite?: boolean;
  /** A word in the name or the category. */
  word: string;
  isInside: (place: MapPlace) => boolean;
}

/** Below this, Overture itself doubts that the place exists. */
const MIN_CONFIDENCE = 0.5;

const NETWORKS: [RegExp, string][] = [
  [/^(?:facebook|fb)\.(?:com|me)$/, "Facebook"],
  [/^instagram\.com$/, "Instagram"],
  [/^linkedin\.com$/, "LinkedIn"],
  [/^tiktok\.com$/, "TikTok"],
  [/^(?:twitter|x)\.com$/, "X"],
  [/^youtube\.com$/, "YouTube"],
  [/^(?:wa\.me|whatsapp\.com)$/, "WhatsApp"],
  [/^linktr\.ee$/, "Linktree"],
];

const webLink = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

/** The social network a link leads to, or null for a website of the business's own. */
export function networkOf(link: string): string | null {
  const url = URL.canParse(webLink(link)) ? new URL(webLink(link)) : null;
  const host = url?.hostname.toLowerCase().split(".").slice(-2).join(".") ?? "";
  return NETWORKS.find(([pattern]) => pattern.test(host))?.[1] ?? null;
}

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
  const lon = lat / Math.max(0.05, Math.cos((at.lat * Math.PI) / 180));
  return { west: at.lon - lon, east: at.lon + lon, south: at.lat - lat, north: at.lat + lat };
}

/** The most exact category decides, so a shop for beauty products counts as beauty. */
const groupOf = (path: readonly string[]) =>
  path.toReversed().flatMap((c) => (Object.keys(KINDS) as KindId[]).filter((id) => (KINDS[id].categories as readonly string[]).includes(c)))[0] ?? null;
const contactsOf = (p: MapPlace) => ({ phone: p.phones?.[0] ?? "", email: p.emails?.[0] ?? "" });
const websiteOf = (p: MapPlace) => p.websites?.find((s) => !networkOf(s)) ?? "";

const pointOf = (place: MapPlace): Point => ({ lat: place.bbox.ymin, lon: place.bbox.xmin });

export const within = (at: Point, km: number) => (place: MapPlace) => distanceKm(at, pointOf(place)) <= km;

/** Many entries give no state, and then the nearest town decides. */
export function inState(state: Town, towns: Town[]) {
  const nearest = stateFinder(towns);
  const codes = new Set(towns.filter((t) => t.size === "state").map((t) => t.code));
  return (place: MapPlace) => {
    const address = place.addresses?.[0];
    if (address?.country && address.country !== state.country) return false;
    const code = address?.region?.replace(/^[A-Z]{2}-/, "") ?? "";
    return codes.has(code) ? code === state.code : nearest(pointOf(place)) === state.name;
  };
}

export const inCountries = (countries: string[]) => {
  const wanted = new Set(countries);
  return (place: MapPlace) => wanted.has(place.addresses?.[0]?.country ?? "");
};

/** Whether a place on the map is a business worth showing. Branches of big brands are left out. */
export function isWanted(p: MapPlace, wanted: Wanted): boolean {
  const path = p.taxonomy?.hierarchy;
  if (!path?.length || (p.confidence ?? 0) < MIN_CONFIDENCE) return false;
  const { phone, email } = contactsOf(p);
  if (wanted.contact === "any" ? !phone && !email : (wanted.contact !== "email" && !phone) || (wanted.contact !== "phone" && !email)) return false;
  if (p.operating_status?.includes("closed") || p.brand?.wikidata || p.brand?.names?.primary) return false;
  const categories: readonly string[] | null = wanted.kind && KINDS[wanted.kind].categories;
  if (categories ? !path.some((c) => categories.includes(c)) : NOT_BUSINESSES.includes(path[0])) return false;
  if (wanted.onlyWebsite ? !websiteOf(p) : !wanted.withWebsite && websiteOf(p)) return false;
  const word = plain(wanted.word);
  if (word && !plain(`${p.names?.primary ?? ""} ${path.join(" ")}`).includes(word)) return false;
  return wanted.isInside(p);
}

/** The ones without a website first, then those with most ways to reach them, then the surest entries. */
export function readBusinesses(places: MapPlace[], wanted: Wanted): Business[] {
  const seen = new Set<string>();
  const ways = (b: Business) => Number(b.phone !== "") + Number(b.email !== "");
  return places
    .filter((p) => isWanted(p, wanted))
    .sort((a, b) => b.confidence! - a.confidence!)
    .flatMap((p): Business[] => {
      const name = p.names?.primary?.trim();
      const { phone, email } = contactsOf(p);
      const website = websiteOf(p);
      const same = `${plain(name ?? "")}|${phone || email}`;
      if (!name || seen.has(same)) return [];
      seen.add(same);
      const address = p.addresses?.[0];
      return [
        {
          ref: `overture/${p.id}`,
          name,
          kind: (p.taxonomy?.primary ?? "").replaceAll("_", " "),
          group: groupOf(p.taxonomy?.hierarchy ?? []),
          address: [address?.freeform, address?.locality].filter(Boolean).join(", "),
          phone,
          email,
          website: website && webLink(website),
          socials: [...new Set([...(p.socials ?? []), ...(p.websites ?? []).filter(networkOf)].map(webLink))],
        },
      ];
    })
    // Sorting keeps the order of equals, so the surest entries stay first within each group.
    .sort((a, b) => Number(a.website !== "") - Number(b.website !== "") || ways(b) - ways(a));
}

/* ----------------------------------------------------------- map parts */

export interface Box {
  west: number;
  east: number;
  south: number;
  north: number;
}

export const overlaps = (a: Box, b: Box) => a.west <= b.east && a.east >= b.west && a.south <= b.north && a.north >= b.south;

/** The parts of the map that hold these towns, the ones with the biggest towns first. */
export function partsFor<P extends Box>(parts: P[], towns: Town[]): P[] {
  const NEAR = 0.05;
  const left = new Set(parts);
  const chosen: P[] = [];
  for (const town of towns.toSorted((a, b) => b.people - a.people)) {
    if (!left.size) break;
    for (const part of left)
      if (town.lon >= part.west - NEAR && town.lon <= part.east + NEAR && town.lat >= part.south - NEAR && town.lat <= part.north + NEAR) {
        chosen.push(part);
        left.delete(part);
      }
  }
  return chosen;
}
