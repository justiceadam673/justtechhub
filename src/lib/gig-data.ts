import "server-only";
import { createHash } from "node:crypto";
import type { z } from "zod";
import { addDays, today } from "./dates";
import { db } from "./db";
import {
  contractsFinderPage,
  findContacts,
  type Gig,
  GIG_SOURCES,
  type GigSource,
  hnComments,
  hnThreads,
  pickThreads,
  readContractsFinder,
  readHackerNews,
  readWorldBank,
  shorten,
  titleOf,
  worldBankNotices,
} from "./gigs";

/** Asking again sooner would only load the same posts. */
const FRESH_HOURS = 6;
/** Older than this, posts aren't shown even when their source can't be reached. */
const KEEP_DAYS = 7;
const SOURCE_SECONDS = 25;

async function ask<T extends z.ZodType>(url: string, shape: T, signal: AbortSignal): Promise<z.output<T>> {
  const answer = await fetch(url, { signal, cache: "no-store", headers: { accept: "application/json" } });
  if (!answer.ok) throw new Error(`${new URL(url).hostname} answered ${answer.status}`);
  return shape.parse(await answer.json());
}

const HN = "https://hn.algolia.com/api/v1/search_by_date";

async function hackerNews(signal: AbortSignal): Promise<Gig[]> {
  // The hiring thread comes from one account. The one for freelancers can be started by anyone.
  const [hiring, freelancers] = await Promise.all([
    ask(`${HN}?tags=story,author_whoishiring&hitsPerPage=12`, hnThreads, signal),
    ask(`${HN}?tags=story&query=seeking%20freelancer&hitsPerPage=20`, hnThreads, signal),
  ]);
  const threads = pickThreads({ hits: [...hiring.hits, ...freelancers.hits] });
  const lists = await Promise.all(
    (["freelance", "contract"] as const).flatMap((kind) =>
      threads[kind].map(async (id) => readHackerNews(await ask(`${HN}?tags=comment,story_${id}&hitsPerPage=1000`, hnComments, signal), id, kind)),
    ),
  );
  return lists.flat();
}

const WORLD_BANK_PAGES = 10;

/** Reads every open notice, a few hundred, because the site's own word search misses many about software. */
async function worldBank(signal: AbortSignal): Promise<Gig[]> {
  const read = (page: number) => {
    const query = new URLSearchParams({ format: "json", rows: "100", os: String(page * 100), srt: "submission_date", order: "desc", deadline_strdate: today() });
    return ask(`https://search.worldbank.org/api/v2/procnotices?${query}`, worldBankNotices, signal);
  };
  const first = await read(0);
  const pages = Math.min(WORLD_BANK_PAGES, Math.ceil(first.total / 100));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => read(i + 1)));
  return [first, ...rest].flatMap((page) => readWorldBank(page, today()));
}

const CONTRACTS_FINDER = "https://www.contractsfinder.service.gov.uk";
const CONTRACTS_FINDER_PAGES = 12;

async function contractsFinder(signal: AbortSignal): Promise<Gig[]> {
  const query = new URLSearchParams({ stages: "tender", limit: "100", publishedFrom: `${addDays(today(), -30)}T00:00:00Z` });
  let url: string | null = `${CONTRACTS_FINDER}/Published/Notices/OCDS/Search?${query}`;
  const found: Gig[] = [];
  for (let page = 0; url && page < CONTRACTS_FINDER_PAGES; page++) {
    const read: z.output<typeof contractsFinderPage> = await ask(url, contractsFinderPage, signal);
    found.push(...readContractsFinder(read, today()));
    const next: string | null | undefined = read.links?.next;
    url = next?.startsWith(`${CONTRACTS_FINDER}/`) ? next : null;
  }
  return found;
}

const READERS: Record<GigSource, (signal: AbortSignal) => Promise<Gig[]>> = {
  hackernews: hackerNews,
  worldbank: worldBank,
  contractsfinder: contractsFinder,
};

async function readFeed(source: GigSource): Promise<{ gigs: Gig[]; failed: boolean }> {
  const sql = await db();
  const [kept] = await sql<{ gigs: Gig[]; fresh: boolean }[]>`
    SELECT gigs, fetched_at > now() - ${FRESH_HOURS}::int * interval '1 hour' AS fresh FROM gig_feeds
    WHERE source = ${source} AND fetched_at > now() - ${KEEP_DAYS}::int * interval '1 day'`;
  if (kept?.fresh) return { gigs: kept.gigs, failed: false };
  try {
    const gigs = (await READERS[source](AbortSignal.timeout(SOURCE_SECONDS * 1000))).filter((g) => g.email || g.phone);
    // Replacing the whole list also forgets the people whose posts are gone.
    await sql`INSERT INTO gig_feeds (source, gigs) VALUES (${source}, ${sql.json(gigs as never)})
      ON CONFLICT (source) DO UPDATE SET gigs = excluded.gigs, fetched_at = now()`;
    return { gigs, failed: false };
  } catch (error) {
    console.error(`Gigs from ${source} failed`, error);
    return { gigs: kept?.gigs ?? [], failed: true };
  }
}

/** Every post from every source, and the names of the sources that didn't answer. */
export async function findGigs(): Promise<{ gigs: Gig[]; failed: string[] }> {
  const sources = Object.keys(GIG_SOURCES) as GigSource[];
  const feeds = await Promise.all(sources.map(readFeed));
  return { gigs: feeds.flatMap((f) => f.gigs), failed: sources.filter((_, i) => feeds[i].failed).map((s) => GIG_SOURCES[s].name) };
}

interface GigLead {
  ref: string;
  name: string;
  email: string;
  phone: string;
  problem: string;
  title: string;
  kind: string;
}

async function saveGigLead(lead: GigLead, ownerId: number): Promise<number> {
  const sql = await db();
  const [row] = await sql<{ id: number }[]>`
    INSERT INTO leads (name, business, email, phone, source, problem, map_ref, gig_title, gig_kind, owner_id)
    VALUES (${lead.name}, ${lead.name}, ${lead.email}, ${lead.phone}, 'Outreach', ${lead.problem}, ${lead.ref}, ${lead.title}, ${lead.kind}, ${ownerId})
    ON CONFLICT (map_ref) DO UPDATE SET map_ref = excluded.map_ref RETURNING id`;
  return row.id;
}

/** Saves a post as a lead, or finds the lead it already is. Null when the post is no longer kept. */
export async function keepGig(ref: string, ownerId: number): Promise<number | null> {
  const sql = await db();
  const [known] = await sql<{ id: number }[]>`SELECT id FROM leads WHERE map_ref = ${ref}`;
  if (known) return known.id;
  const [row] = await sql<{ gig: Gig }[]>`
    SELECT gig FROM gig_feeds, jsonb_array_elements(gigs) AS gig WHERE gig->>'ref' = ${ref} LIMIT 1`;
  if (!row) return null;
  const { gig } = row;
  const facts = [`Posted on ${GIG_SOURCES[gig.source].name}: ${gig.link}`, gig.closes && `Closes: ${gig.closes}`, gig.place, gig.text];
  return saveGigLead(
    {
      ref,
      name: shorten(gig.who || gig.title, 200),
      email: gig.email,
      phone: gig.phone.slice(0, 40),
      problem: facts.filter(Boolean).join("\n"),
      title: gig.title,
      kind: gig.kind,
    },
    ownerId,
  );
}

export interface PastedGig {
  text: string;
  who: string;
  contact: string;
  link: string;
}

/** Saves a post that someone copied from elsewhere. Null when it says no way to reach the poster. */
export async function keepPastedGig({ text, who, contact, link }: PastedGig, ownerId: number): Promise<number | null> {
  const typed = findContacts(contact);
  const inPost = findContacts(text);
  // What was typed counts most. A lone local number is kept as it is.
  const phone = typed.phone || (!typed.email && /^[\d\s().+-]{7,}$/.test(contact) ? contact : "") || inPost.phone;
  const email = typed.email || inPost.email;
  if (!phone && !email) return null;
  const title = titleOf(text);
  return saveGigLead(
    {
      ref: `gig/pasted/${createHash("sha256").update(`${text}|${email}|${phone}`).digest("hex").slice(0, 24)}`,
      name: shorten(who || title, 200),
      email,
      phone: phone.slice(0, 40),
      problem: [link && `Seen at: ${link}`, text].filter(Boolean).join("\n"),
      title,
      kind: "freelance",
    },
    ownerId,
  );
}
