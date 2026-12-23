const ZONE = "Africa/Lagos";

/** Dates without a time are plain YYYY-MM-DD strings, in the company's own time zone. */
export const today = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(now);

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );

export const formatDateTime = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: ZONE }).format(date);

/** The Monday of the week a date is in. */
export function weekStart(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

/** Days from one date to another, counting both. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;

/** Moves a "YYYY-MM" month by a number of months. */
export function addMonths(month: string, count: number): string {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + count);
  return d.toISOString().slice(0, 7);
}

export const formatMonth = (month: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

/** Reads "2", "1.5" or "1:30" as minutes. Returns null for anything else, or for more than a day. */
export function parseHours(input: string): number | null {
  const clean = input.trim().replace(",", ".");
  const clock = /^(\d{1,2}):([0-5]\d)$/.exec(clean);
  const minutes = clock
    ? Number(clock[1]) * 60 + Number(clock[2])
    : /^\d{1,2}(\.\d{1,2})?$/.test(clean)
      ? Math.round(Number(clean) * 60)
      : 0;
  return minutes >= 1 && minutes <= 1440 ? minutes : null;
}

export function formatHours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(" ") || "0h";
}
