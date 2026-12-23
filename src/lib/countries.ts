/** Two-letter country codes by continent, from ISO 3166. */
const CODES = {
  africa: "AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW",
  asia: "AE AF AM AZ BD BH BN BT CN CY GE HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE",
  europe: "AD AL AT BA BE BG BY CH CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM UA VA XK",
  "north-america": "AG AI AW BB BM BQ BS BZ CA CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MQ MS MX NI PA PM PR SV SX TC TT US VC VG VI",
  "south-america": "AR BO BR CL CO EC FK GF GY PE PY SR UY VE",
  oceania: "AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PW SB TK TO TV VU WF WS",
} as const;

export type ContinentId = keyof typeof CODES;

export const CONTINENTS: Record<ContinentId, string> = {
  africa: "Africa",
  asia: "Asia",
  europe: "Europe",
  "north-america": "North America",
  "south-america": "South America",
  oceania: "Oceania",
};

export const WORLD = "world";

const CODES_OF = Object.fromEntries(Object.entries(CODES).map(([id, codes]) => [id, codes.split(" ")])) as Record<ContinentId, string[]>;
const ALL_CODES = Object.values(CODES_OF).flat();

const names = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string) => names.of(code) ?? code;

/** Every country by name, with the ones the company looks in most first. */
const FIRST = ["NG", "GH", "KE", "ZA", "GB", "US"];
export const COUNTRY_CODES = [
  ...FIRST,
  ...ALL_CODES.filter((c) => !FIRST.includes(c)).sort((a, b) => countryName(a).localeCompare(countryName(b))),
];

/** The countries behind a choice in the form: one country, a continent or the world. Null for anything else. */
export function countriesIn(region: string): string[] | null {
  if (region === WORLD) return ALL_CODES;
  if (region in CODES_OF) return CODES_OF[region as ContinentId];
  return ALL_CODES.includes(region) ? [region] : null;
}

export const regionName = (region: string) =>
  region === WORLD ? "the whole world" : (CONTINENTS[region as ContinentId] ?? countryName(region));
