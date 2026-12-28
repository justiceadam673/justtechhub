/** What a look at a website's first page can tell. Kept free of server code so that it can be tested on its own. */

/** Each fault as staff see it, and as the owner of the website reads it. */
export const FAULTS = {
  gone: { short: "Doesn’t open", says: "It didn’t open when I tried it, so visitors may not reach you." },
  missing: { short: "Page not found", says: "The address on your business listing leads to a “page not found” message." },
  broken: { short: "Shows an error", says: "It showed an error instead of your page when I tried it." },
  unsafe: { short: "Security warning", says: "Its security certificate isn’t valid, so browsers warn people before they open it." },
  unfinished: { short: "Not finished", says: "It shows an unfinished or placeholder page." },
  insecure: { short: "Not secure (no https)", says: "It has no secure connection, so browsers mark it as “Not secure”." },
  phone: { short: "Not made for phones", says: "It isn’t set up for phone screens, so people have to zoom in to read it." },
  old: { short: "Out of date", says: "The year at the bottom is old, so people may wonder if you’re still open." },
  untitled: { short: "No real page title", says: "Its page title doesn’t say who you are, and that is what people see in Google." },
} as const;
export type FaultId = keyof typeof FAULTS;

/** The worst first. */
export const FAULT_IDS = Object.keys(FAULTS) as FaultId[];
export const isFault = (id: string): id is FaultId => Object.hasOwn(FAULTS, id);

export const worstFirst = (a: FaultId[], b: FaultId[]) =>
  Math.min(...a.map((f) => FAULT_IDS.indexOf(f))) - Math.min(...b.map((f) => FAULT_IDS.indexOf(f))) || b.length - a.length;

const visible = (html: string) =>
  html
    .replace(/<(script|style|noscript|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Faults in the page itself. Only what the page plainly shows counts, because the owner will be told about it. */
export function readPage(html: string, year: number): FaultId[] {
  // A page that only sends visitors on says nothing about the real one.
  if (/<meta[^>]+http-equiv=["']?refresh/i.test(html) || /<frameset/i.test(html)) return [];
  const words = visible(html);
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1].trim() ?? null;
  if (
    /^(?:index of \/|apache2 \w+ default page|welcome to nginx|iis windows)/i.test(title ?? "") ||
    (words.length < 600 && /coming soon|under construction|domain (?:name )?(?:is )?(?:for sale|parked)|website is being built|launching soon/i.test(`${title} ${words}`))
  )
    return ["unfinished"];
  const faults: FaultId[] = [];
  if (/<body/i.test(html) && !/<meta[^>]+name=["']?viewport/i.test(html)) faults.push("phone");
  const years = [...html.matchAll(/(?:©|&copy;|&#169;|copyright)[^<\d]{0,40}((?:19|20)\d{2})(?:\s*(?:-|–|—|&ndash;|to)\s*((?:19|20)\d{2}))?/gi)].map((m) => Number(m[2] ?? m[1]));
  if (years.length && Math.max(...years) <= year - 3) faults.push("old");
  if (title !== null && /^(?:|home|home ?page|index|untitled(?: document)?|my (?:web)?site|welcome|new page(?: \d+)?)$/i.test(title)) faults.push("untitled");
  return faults;
}

/** What a failed visit proves. Null when it may be our own connection, or the site keeping robots out. */
export function readFailure(code: string | undefined): FaultId | null {
  if (code === "ENOTFOUND" || code === "ECONNREFUSED") return "gone";
  if (code === "CERT_HAS_EXPIRED" || code === "ERR_TLS_CERT_ALTNAME_INVALID" || code === "DEPTH_ZERO_SELF_SIGNED_CERT") return "unsafe";
  return null;
}

export function readStatus(status: number): FaultId | null {
  if (status === 404 || status === 410) return "missing";
  return status === 500 || status === 502 || status === 504 ? "broken" : null;
}
