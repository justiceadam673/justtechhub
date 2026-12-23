/** Reads OpenStreetMap answers. Kept free of server code so that it can be tested on its own. */

export const KINDS = {
  shops: { label: "Shops", filters: ['["shop"]'] },
  food: { label: "Restaurants and cafés", filters: ['["amenity"~"^(restaurant|cafe|fast_food|bar)$"]'] },
  hotels: { label: "Hotels and guest houses", filters: ['["tourism"~"^(hotel|guest_house|hostel|motel)$"]'] },
  schools: { label: "Schools and colleges", filters: ['["amenity"~"^(school|college|university|kindergarten)$"]'] },
  health: {
    label: "Clinics and pharmacies",
    filters: ['["amenity"~"^(clinic|hospital|doctors|dentist|pharmacy)$"]'],
  },
  beauty: { label: "Salons and spas", filters: ['["shop"~"^(hairdresser|beauty|massage)$"]'] },
  offices: { label: "Offices and agencies", filters: ['["office"]["office"!="government"]'] },
  leisure: {
    label: "Gyms and event venues",
    filters: ['["leisure"~"^(fitness_centre|sports_centre)$"]', '["amenity"~"^(events_venue|conference_centre)$"]'],
  },
} as const;

export type KindId = keyof typeof KINDS;

export interface MapElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export interface Business {
  ref: string;
  name: string;
  kind: string;
  address: string;
  phone: string;
  email: string;
  website: string;
}

export const cleanPlace = (place: string) =>
  place
    .replace(/["\\\n\r]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60)
    .replace(/(^|[\s-])\p{Ll}/gu, (c) => c.toUpperCase());

const PLACE_ORDER = ["city", "town", "suburb", "quarter", "neighbourhood", "village"];

/** When several places share a name, the biggest wins. */
export function pickPlace(elements: MapElement[]): { lat: number; lon: number } | null {
  const rank = (e: MapElement) => {
    const i = PLACE_ORDER.indexOf(e.tags?.place ?? "");
    return i === -1 ? PLACE_ORDER.length : i;
  };
  const best = elements.filter((e) => e.lat !== undefined && e.lon !== undefined).sort((a, b) => rank(a) - rank(b))[0];
  return best ? { lat: best.lat!, lon: best.lon! } : null;
}

export const placeQuery = (place: string, country: string) =>
  `[out:json][timeout:18];area["ISO3166-1"="${country}"]["admin_level"="2"]->.c;` +
  `node(area.c)["place"~"^(${PLACE_ORDER.join("|")})$"]["name"="${place}"];out 20;`;

export const businessQuery = (kind: KindId, at: { lat: number; lon: number }, km: number) =>
  `[out:json][timeout:18];(` +
  KINDS[kind].filters.map((f) => `nwr(around:${km * 1000},${at.lat},${at.lon})["name"]${f};`).join("") +
  `);out center tags 400;`;

/** Best prospects first: no website, then reachable, then by name. Branches of big brands are left out. */
export function readBusinesses(elements: MapElement[]): Business[] {
  const list = elements.flatMap((e): Business[] => {
    const t = e.tags ?? {};
    if (!t.name || t.brand || t["brand:wikidata"]) return [];
    const kind = t.shop && t.shop !== "yes" ? `${t.shop} shop` : t.amenity || t.tourism || t.office || t.leisure || "shop";
    return [
      {
        ref: `${e.type}/${e.id}`,
        name: t.name,
        kind: kind.replaceAll("_", " "),
        address: [[t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" "), t["addr:suburb"], t["addr:city"]]
          .filter(Boolean)
          .join(", "),
        phone: t.phone || t["contact:phone"] || t["contact:mobile"] || t.mobile || t["contact:whatsapp"] || "",
        email: t.email || t["contact:email"] || "",
        website: t.website || t["contact:website"] || t.url || "",
      },
    ];
  });
  const score = (b: Business) => (b.website ? 0 : 2) + (b.phone || b.email ? 1 : 0);
  return list.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}
