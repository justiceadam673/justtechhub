import { z } from "zod";
import { whatsappNumber } from "./outreach.ts";

/** Reads posted work out of public sources. Kept free of server code so that it can be tested on its own. */

export const GIG_KINDS = {
  freelance: "Freelance work",
  contract: "Contract jobs",
  tender: "Tenders",
} as const;
export type GigKind = keyof typeof GIG_KINDS;

export const GIG_SOURCES = {
  hackernews: { name: "Hacker News", site: "https://news.ycombinator.com/submitted?id=whoishiring" },
  worldbank: { name: "World Bank projects", site: "https://projects.worldbank.org/en/projects-operations/procurement" },
  contractsfinder: { name: "UK Contracts Finder", site: "https://www.contractsfinder.service.gov.uk" },
} as const;
export type GigSource = keyof typeof GIG_SOURCES;

export interface Gig {
  ref: string;
  source: GigSource;
  kind: GigKind;
  title: string;
  /** The person or organisation that posted it, when it says. */
  who: string;
  place: string;
  text: string;
  /** The day it was posted. */
  posted: string;
  /** The last day to answer, when there is one. */
  closes: string | null;
  link: string;
  email: string;
  phone: string;
}

/* --------------------------------------------------------------- reading */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export const plainText = (html: string) =>
  html
    .replace(/<a\s[^>]*href="([^"]*)"[^>]*>[\s\S]*?<\/a>/gi, "$1")
    .replace(/<(?:p|br|div|li|tr|h\d)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w+));/gi, (whole, hex, number, name) => {
      if (name) return ENTITIES[name.toLowerCase()] ?? whole;
      const code = hex ? parseInt(hex, 16) : Number(number);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/[ \t\r]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

export const shorten = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** The sentence of a copied post that says what is wanted, without the greeting before it or the number after it. */
export function titleOf(post: string): string {
  const sentences = post
    .split(/\n|(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 5);
  const wants = sentences.find((s) => /\b(?:need|needs|needed|looking|want|wants|wanted|seeking|searching|hire|hiring|require|build|redesign)\b/i.test(s));
  return shorten((wants ?? sentences[0] ?? post).replace(/[.\s]+$/, ""), 140);
}

const oneLine = (text: string, max: number) => shorten(text.replace(/\s+/g, " ").trim(), max);

/** Finds how to reach whoever wrote a text, also when the address is written as "name [at] site [dot] com". */
export function findContacts(text: string): { email: string; phone: string } {
  const open = text
    .replace(/\s*[[({<]\s*(?:at|@)\s*[\])}>]\s*/gi, "@")
    .replace(/\s*[[({<]\s*(?:dot|\.)\s*[\])}>]\s*/gi, ".")
    .replace(/([\w.+-]+)\s+at\s+([\w-]+)\s+dot\s+([a-z]{2,})\b/gi, "$1@$2.$3");
  const email = /[a-z0-9][\w.+-]*@(?:[a-z0-9-]+\.)+[a-z]{2,}/i.exec(open)?.[0].toLowerCase() ?? "";
  const chat = /(?:wa\.me\/|whatsapp\.com\/send\/?\?phone=)\+?(\d{8,15})/i.exec(open)?.[1];
  if (chat) return { email, phone: `+${chat}` };
  const world = /(?<![\w/=+.-])\+\d(?:[ ().-]{0,2}\d){8,14}(?!\d)/.exec(open)?.[0];
  const nigerian = /(?<![\w/=+.-])(?:0|234[ -]?)[789][01](?:[ .-]?\d){8}(?!\d)/.exec(open)?.[0];
  return { email, phone: (world ?? nigerian ?? "").trim() };
}

const CALLING_CODES: Record<string, string> = {
  Angola: "244", Bangladesh: "880", Benin: "229", Botswana: "267", "Burkina Faso": "226", Burundi: "257", Cameroon: "237", Chad: "235",
  Ethiopia: "251", Gabon: "241", "Gambia, The": "220", Ghana: "233", Guinea: "224", India: "91", Kenya: "254", Lesotho: "266", Liberia: "231",
  Madagascar: "261", Malawi: "265", Mali: "223", Mozambique: "258", Nepal: "977", Niger: "227", Pakistan: "92", Philippines: "63", Rwanda: "250",
  Senegal: "221", "Sierra Leone": "232", Somalia: "252", "South Africa": "27", "South Sudan": "211", Tanzania: "255", Togo: "228",
  Uganda: "256", "United Kingdom": "44", Zambia: "260", Zimbabwe: "263",
};

/** Puts the country code on a local number. Without it a foreign number could be taken for a Nigerian one, and reach a stranger. */
export function worldPhone(phone: string, country: string): string {
  const first = phone.split(/[;,/]/)[0].trim();
  if (first.replace(/\D/g, "").length < 7) return "";
  if (country === "Nigeria" || /^(?:\+|00)/.test(first)) return first;
  const digits = first.replace(/\D/g, "");
  const code = CALLING_CODES[country];
  if (code && digits.startsWith(code) && digits.length >= code.length + 7) return `+${digits}`;
  if (code && digits.startsWith("0") && digits.length >= 9) return `+${code}${digits.slice(1)}`;
  return whatsappNumber(first) ? "" : first;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Reads "2026-12-22T00:00:00Z" and "22-Dec-2026" as a day. */
export function readDay(text: string | null | undefined): string | null {
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(text ?? "");
  if (iso) return iso[1];
  const named = /^(\d{1,2})[- ]([a-z]{3})[a-z]*[- ](\d{4})/i.exec(text ?? "");
  const month = named ? MONTHS.indexOf(named[2].toLowerCase()) + 1 : 0;
  return named && month ? `${named[3]}-${String(month).padStart(2, "0")}-${named[1].padStart(2, "0")}` : null;
}

const SOFTWARE =
  /\b(?:software|web ?sites?|web[- ]?(?:portal|based|app\w*|design|develop\w*)|mobile app\w*|apps?|portals?|databases?|information (?:management )?systems?|management information|MIS|ERP|e-?(?:commerce|learning|government|procurement)|digital (?:platform|service|system|solution)s?|online (?:platform|system)s?|(?:ICT|IT) (?:system|solution|platform|consult\w*|develop\w*)|programmers?|(?:system|software|web|app\w*) developers?|system develop\w*|automation|API|data platform|dashboards?)\b/i;

/** Buying machines often mentions the software on them. */
const MACHINES = /\b(?:desktops?|laptops?|computers|printers?|projectors?|hardware|equipment|devices|servers|furniture|vehicles|audio|visual)\b/i;
const MAKING = /\b(?:develop\w*|design\w*|web ?sites?|portals?|(?:web|mobile) app\w*|automation)\b/i;

/** Whether a tender is about building or changing software. */
export const isSoftware = (text: string) => SOFTWARE.test(text) && (!MACHINES.test(text) || MAKING.test(text));

/* ---------------------------------------------------------- Hacker News */

export const hnThreads = z.object({ hits: z.array(z.object({ objectID: z.string(), title: z.string().nullish(), created_at: z.string(), num_comments: z.number().nullish() })) });
export const hnComments = z.object({
  hits: z.array(
    z.object({
      objectID: z.string(),
      author: z.string().nullish(),
      parent_id: z.number().nullish(),
      comment_text: z.string().nullish(),
      created_at: z.string(),
    }),
  ),
});

/** The month's thread for contract jobs, and the last two for freelancers, which get far fewer posts. */
export function pickThreads({ hits }: z.output<typeof hnThreads>) {
  const newest = hits.toSorted((a, b) => b.created_at.localeCompare(a.created_at));
  const find = (title: RegExp, months: number) => {
    const named = Map.groupBy(newest, (h) => h.title ?? "");
    return [...named]
      .filter(([name]) => title.test(name))
      .slice(0, months)
      // Now and then someone starts the same thread twice, and people answer in one of them.
      .map(([, same]) => same.toSorted((a, b) => (b.num_comments ?? 0) - (a.num_comments ?? 0))[0].objectID);
  };
  return { freelance: find(/^Ask HN: .*seeking freelancer\?/i, 2), contract: find(/^Ask HN: Who is hiring\?/i, 1) };
}

const NO_COMPANIES = /\bno\s+(?:[\w,/&-]+\s+){0,4}(?:agenc|dev(?:elopment)? shops?|outsourc|third[- ]part)|\bindividuals only\b/i;
const TAKES_CONTRACTS = /\b(?<!smart )(?:contract(?:or|ors|ing)?|freelancers?|freelance|agency|agencies|consultants?)\b/i;
/** Said further down in a post for an ordinary job. */
const ALSO_CONTRACTS =
  /\b(?:contractors?|freelancers?|agencies|consultants?)\s+(?:are\s+|is\s+)?(?:also\s+)?(?:welcome|ok|okay|considered)\b|\bopen to (?:\w+[\s,/]+(?:and |or )?){0,3}(?:contract(?:ors?)?|freelancers?|agencies|consultants?)\b/i;
const OUR_WORK = /\b(?:engineers?|developers?|software|full[- ]?stack|front[- ]?end|back[- ]?end|programmers?|web|mobile|apps?|designers?|architects?|devops|data)\b/i;
const NOT_OUR_WORK = /\b(?:sales|marketing|recruiter|research tester|account executive)\b/i;

const takesUs = (head: string, text: string) =>
  (TAKES_CONTRACTS.test(head) || ALSO_CONTRACTS.test(text)) && OUR_WORK.test(head) && !NOT_OUR_WORK.test(head);

/**
 * People looking for freelancers, and companies whose post offers contract work. Ordinary jobs are left out, because
 * the thread asks readers to write only about a job they want themselves. So are posts that say no to companies.
 */
export function readHackerNews({ hits }: z.output<typeof hnComments>, thread: string, kind: "freelance" | "contract"): Gig[] {
  return hits.flatMap((hit): Gig[] => {
    if (String(hit.parent_id) !== thread || !hit.comment_text) return [];
    const text = plainText(hit.comment_text);
    const [head = ""] = text.split("\n");
    if (kind === "freelance" ? !/^\W*seeking\s+(?:a\s+)?freelancers?/i.test(text) : !takesUs(head, text)) return [];
    if (NO_COMPANIES.test(text)) return [];
    const rest = text.replace(/^\W*seeking\s+(?:a\s+)?freelancers?[\s|:,.–—-]*/i, "");
    const line = kind === "freelance" ? (rest.split("\n").find((l) => l.trim().length > 20) ?? rest) : head;
    return [
      {
        ref: `gig/hackernews/${hit.objectID}`,
        source: "hackernews",
        kind,
        title: shorten(line.replace(/https?:\/\/\S+/g, "").replace(/\s*\|\s*/g, ", ").trim(), 140) || "Freelance work",
        who: kind === "contract" ? shorten(head.split("|")[0].replace(/\(?https?:\/\/\S+/g, "").trim(), 80) : "",
        place: /\bremote\b/i.test(text) ? "Remote" : "",
        text: shorten(text, 3000),
        posted: readDay(hit.created_at) ?? "",
        closes: null,
        link: `https://news.ycombinator.com/item?id=${hit.objectID}`,
        ...findContacts(text),
      },
    ];
  });
}

/* ------------------------------------------------------------ World Bank */

const words = z.string().nullish().transform((v) => v?.trim() ?? "");

export const worldBankNotices = z.object({
  total: z.coerce.number().catch(0),
  procnotices: z.array(
    z.object({
      id: z.string(),
      notice_type: words,
      noticedate: words,
      submission_deadline_date: words,
      submission_date: words,
      project_ctry_name: words,
      contact_ctry_name: words,
      project_name: words,
      bid_reference_no: words,
      bid_description: words,
      contact_name: words,
      contact_organization: words,
      contact_email: words,
      contact_phone_no: words,
      notice_text: words,
    }),
  ),
});

export function readWorldBank({ procnotices }: z.output<typeof worldBankNotices>, today: string): Gig[] {
  return procnotices.flatMap((n): Gig[] => {
    const closes = readDay(n.submission_deadline_date);
    if (!closes || closes < today || /award/i.test(n.notice_type) || !isSoftware(n.bid_description)) return [];
    const text = [n.bid_reference_no && `Reference: ${n.bid_reference_no}`, n.project_name && `Project: ${n.project_name}`, plainText(n.notice_text)];
    return [
      {
        ref: `gig/worldbank/${n.id}`,
        source: "worldbank",
        kind: "tender",
        title: oneLine(n.bid_description, 200),
        who: n.contact_organization || n.contact_name,
        place: n.project_ctry_name || n.contact_ctry_name,
        text: shorten(text.filter(Boolean).join("\n"), 3000),
        posted: readDay(n.noticedate) ?? readDay(n.submission_date) ?? "",
        closes,
        link: `https://projects.worldbank.org/en/projects-operations/procurement-detail/${encodeURIComponent(n.id)}`,
        email: findContacts(n.contact_email).email,
        phone: worldPhone(n.contact_phone_no, n.contact_ctry_name || n.project_ctry_name),
      },
    ];
  });
}

/* ---------------------------------------------------- UK Contracts Finder */

const code = z.object({ id: z.union([z.string(), z.number()]).transform(String).nullish() }).nullish();

export const contractsFinderPage = z.object({
  releases: z.array(
    z.object({
      id: z.string(),
      date: words,
      tender: z
        .object({
          title: words,
          description: words,
          classification: code,
          tenderPeriod: z.object({ endDate: words }).nullish(),
          value: z.object({ amount: z.number().nullish(), currency: words }).nullish(),
        })
        .nullish(),
      parties: z
        .array(
          z.object({
            name: words,
            roles: z.array(z.string()).nullish(),
            contactPoint: z.object({ name: words, email: words, telephone: words }).nullish(),
          }),
        )
        .nullish(),
    }),
  ),
  links: z.object({ next: z.string().nullish() }).nullish(),
});

/** The codes for software packages and for IT services. */
const SOFTWARE_CODES = /^(?:48|72)/;

export function readContractsFinder({ releases }: z.output<typeof contractsFinderPage>, today: string): Gig[] {
  return releases.flatMap(({ id, date, tender, parties }): Gig[] => {
    const closes = readDay(tender?.tenderPeriod?.endDate);
    if (!tender || !closes || closes < today) return [];
    const coded = SOFTWARE_CODES.test(tender.classification?.id ?? "") && !MACHINES.test(tender.title);
    if (!coded && !isSoftware(tender.title)) return [];
    const buyer = parties?.find((p) => p.roles?.includes("buyer")) ?? parties?.[0];
    const notice = id.slice(0, 36);
    const worth = tender.value?.amount && tender.value.amount > 1 ? `Worth: ${tender.value.currency || "GBP"} ${tender.value.amount.toLocaleString("en")}` : "";
    return [
      {
        ref: `gig/contractsfinder/${notice}`,
        source: "contractsfinder",
        kind: "tender",
        title: oneLine(tender.title, 200),
        who: buyer?.name ?? "",
        place: "United Kingdom",
        text: shorten([worth, plainText(tender.description)].filter(Boolean).join("\n"), 3000),
        posted: readDay(date) ?? "",
        closes,
        link: `https://www.contractsfinder.service.gov.uk/Notice/${encodeURIComponent(notice)}`,
        email: findContacts(buyer?.contactPoint?.email ?? "").email,
        phone: worldPhone(buyer?.contactPoint?.telephone ?? "", "United Kingdom"),
      },
    ];
  });
}

/* ------------------------------------------------------------- searching */

export interface GigQuestion {
  kind: GigKind | null;
  contact: "any" | "email" | "whatsapp";
  word: string;
}

const canChat = (gig: Gig) => whatsappNumber(gig.phone) !== null;

/** The posts that can be answered, the newest first. A post without an email or a number is left out. */
export function chooseGigs(gigs: Gig[], q: GigQuestion, today: string): Gig[] {
  const wanted = q.word.toLowerCase().split(/\s+/).filter(Boolean);
  const seen = new Set<string>();
  // The same tender is sometimes published again with a new number.
  const same = (g: Gig) => `${g.who}|${g.title}`.toLowerCase();
  return gigs
    .toSorted((a, b) => b.posted.localeCompare(a.posted))
    .filter((g) => {
      if ((q.kind && g.kind !== q.kind) || (g.closes && g.closes < today) || seen.has(same(g))) return false;
      if (q.contact === "email" ? !g.email : q.contact === "whatsapp" ? !canChat(g) : !g.email && !g.phone) return false;
      const all = `${g.title} ${g.who} ${g.place} ${g.text}`.toLowerCase();
      return wanted.every((w) => all.includes(w)) && Boolean(seen.add(same(g)));
    });
}

/** Where people ask for programmers but don't let a website search. These open Google in the reader's own browser. */
const POST_SITES = {
  Facebook: "facebook.com",
  LinkedIn: "linkedin.com/posts",
  X: "x.com",
  Instagram: "instagram.com",
  Nairaland: "nairaland.com",
  Reddit: "reddit.com/r/forhire",
} as const;
export const POST_NETWORKS = Object.keys(POST_SITES) as (keyof typeof POST_SITES)[];

/** Sites with many small jobs, where the answer has to be given on the site itself. */
export const JOB_SITES = {
  Upwork: "https://www.upwork.com/nx/search/jobs/?q=website&sort=recency",
  Freelancer: "https://www.freelancer.com/jobs/website-design",
} as const;

export function postSearch(network: keyof typeof POST_SITES, place: string): string {
  const near = place.replace(/"/g, "").trim();
  const asks =
    network === "Reddit"
      ? '"[Hiring]" (website OR app OR developer OR programmer)'
      : '("need a web developer" OR "looking for a web developer" OR "need a programmer" OR "looking for a programmer" OR "need a website" OR "need an app developer")';
  const q = [`site:${POST_SITES[network]}`, asks, near && `"${near}"`].filter(Boolean).join(" ");
  // qdr:m keeps to the last month.
  return `https://www.google.com/search?${new URLSearchParams({ q, tbs: "qdr:m" })}`;
}
