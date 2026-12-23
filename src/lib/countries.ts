export const COUNTRIES = { NG: "Nigeria", GH: "Ghana", KE: "Kenya", ZA: "South Africa", GB: "United Kingdom" } as const;
export type CountryId = keyof typeof COUNTRIES;

/** The square each country fits in, so that the rest of the world is never downloaded. */
export const COUNTRY_BOXES: Record<CountryId, { west: number; east: number; south: number; north: number }> = {
  NG: { west: 2.6, east: 14.7, south: 4.1, north: 14 },
  GH: { west: -3.3, east: 1.3, south: 4.6, north: 11.2 },
  KE: { west: 33.9, east: 42, south: -4.8, north: 5.1 },
  ZA: { west: 16.4, east: 33, south: -35, north: -22.1 },
  GB: { west: -8.7, east: 1.8, south: 49.8, north: 60.9 },
};
