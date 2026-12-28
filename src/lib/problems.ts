import "server-only";
import { countriesIn, countryName, WORLD } from "./countries";
import { today } from "./dates";
import { db } from "./db";
import { FEED_IDS, FEEDS, type FeedId } from "./problem-feeds";
import { KNOWN_PROBLEMS, type KnownProblem, type Need } from "./problem-list";
import {
  asksFor,
  FIGURE_CODES,
  type Figure,
  figureUrl,
  hackerNewsUrl,
  matcher,
  measure,
  type ProblemQuestion,
  rank,
  type RankedProblem,
  readFeed,
  readFigures,
  readHackerNews,
  readStack,
  safeWord,
  stackUrl,
  type Voice,
} from "./problem-search";

const FIGURE_HOURS = 24 * 30;
const ASK_HOURS = 72;
const FEED_MINUTES = 55;
/** A source that didn't answer is left alone for a while, so it doesn't slow down every search. */
const RETRY_MINUTES = 10;
const HEADLINE_DAYS = 30;
const MOST_HEADLINES = 10_000;
const ASK_YEARS = 2;

async function get(url: string): Promise<Response> {
  const answer = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
    headers: { "user-agent": "Mozilla/5.0 (compatible; HeadlineReader/1.0)" },
  });
  if (!answer.ok) throw new Error(`${new URL(url).hostname} answered ${answer.status}`);
  return answer;
}
const getJson = async (url: string) => (await get(url)).json();

type Kept<T> = Map<string, T>;

/** Hands back what is stored for each key, and reads again what is too old. When a source doesn't answer, the older copy is used. */
async function keep<T>(keys: string[], hours: number, load: (key: string) => Promise<T>): Promise<{ kept: Kept<T>; failed: string[] }> {
  const sql = await db();
  const rows = await sql<{ key: string; result: T | null; due: boolean }[]>`
    SELECT key, result, retry_at < now() AS due FROM problem_sources WHERE key = ANY(${keys})`;
  const stored = new Map(rows.map((r) => [r.key, r]));
  const kept: Kept<T> = new Map(rows.flatMap((r) => (r.result === null ? [] : [[r.key, r.result]])));
  await Promise.all(
    keys
      .filter((key) => stored.get(key)?.due ?? true)
      .map(async (key) => {
        try {
          const result = await load(key);
          kept.set(key, result);
          await sql`INSERT INTO problem_sources (key, result, retry_at) VALUES (${key}, ${sql.json(result as never)}, now() + ${hours}::int * interval '1 hour')
            ON CONFLICT (key) DO UPDATE SET result = excluded.result, read_at = now(), retry_at = excluded.retry_at`;
        } catch (error) {
          console.error(`Problem search couldn’t read ${key}`, error);
          await sql`INSERT INTO problem_sources (key, retry_at) VALUES (${key}, now() + ${RETRY_MINUTES}::int * interval '1 minute')
            ON CONFLICT (key) DO UPDATE SET retry_at = excluded.retry_at`;
        }
      }),
  );
  return { kept, failed: keys.filter((key) => !kept.has(key)) };
}

/* ----------------------------------------------------------------- sources */

const readAllFigures = () => keep<Record<string, Figure>>(FIGURE_CODES, FIGURE_HOURS, async (code) => {
  const figures = readFigures(await getJson(figureUrl(code)));
  if (!Object.keys(figures).length) throw new Error("No figures in the answer");
  return figures;
});

async function readAsks(what: { problem: KnownProblem } | { word: string }): Promise<Voice[]> {
  const { hacker, stack } = asksFor(what);
  const since = Math.floor(Date.now() / 1000) - ASK_YEARS * 365 * 86_400;
  const answers = await Promise.allSettled([
    ...hacker.map(async (words) => readHackerNews(await getJson(hackerNewsUrl(words, since)))),
    ...stack.map(async ([site, words]) => readStack(await getJson(stackUrl(site, words)), site)),
  ]);
  const read = answers.flatMap((a) => (a.status === "fulfilled" ? [a.value] : []));
  if (!read.length) throw new Error("None of the question sites answered");
  return read.flat();
}

const ASKED = new Map(KNOWN_PROBLEMS.filter((p) => p.asked).map((problem) => [`asks:${problem.id}`, problem]));
const problemAsks = () => keep([...ASKED.keys()], ASK_HOURS, (key) => readAsks({ problem: ASKED.get(key)! }));
const wordAsks = (word: string) => keep([`word:${word.toLowerCase()}`], ASK_HOURS, () => readAsks({ word }));

/** Reads the newspapers that haven't been read in the last hour, and gives back how many new headlines each had. The headlines add up over time, so older ones stay in the count. */
export async function readPapers() {
  const sql = await db();
  const due = await sql<{ key: string }[]>`
    INSERT INTO problem_sources (key, retry_at) SELECT key, now() + ${FEED_MINUTES}::int * interval '1 minute' FROM unnest(${FEED_IDS.map((id) => `feed:${id}`)}::text[]) AS key
    ON CONFLICT (key) DO UPDATE SET retry_at = excluded.retry_at WHERE problem_sources.retry_at < now() RETURNING key`;
  const added: Partial<Record<FeedId, number>> = {};
  if (!due.length) return added;
  await Promise.all(
    due.map(async ({ key }) => {
      const id = key.slice(5) as FeedId;
      try {
        const oldest = Date.now() - HEADLINE_DAYS * 86_400_000;
        const listed = readFeed(await (await get(FEEDS[id].url)).text());
        // Some sites answer a server they don't trust with an ordinary page instead of an error.
        if (!listed.length) throw new Error("No headlines in the answer");
        const found = listed.filter((h) => h.at.getTime() > oldest && h.url.length < 1000);
        const rows = [...new Map(found.map((h) => [h.url, { url: h.url, title: h.title, feed: id, said_at: h.at }])).values()];
        added[id] = rows.length ? (await sql`INSERT INTO problem_headlines ${sql(rows)} ON CONFLICT (url) DO NOTHING`).count : 0;
        await sql`UPDATE problem_sources SET result = 'true', read_at = now() WHERE key = ${key}`;
      } catch (error) {
        console.error(`Problem search couldn’t read ${key}`, error);
        await sql`UPDATE problem_sources SET result = 'false' WHERE key = ${key}`;
      }
    }),
  );
  await sql`DELETE FROM problem_headlines WHERE said_at < now() - ${HEADLINE_DAYS}::int * interval '1 day'`;
  // Nobody asks for most typed words twice.
  await sql`DELETE FROM problem_sources WHERE key LIKE 'word:%' AND retry_at < now() - interval '7 days'`;
  return added;
}

/** Headlines from papers of the region, and those from elsewhere that name one of its countries. */
async function headlinesFor(region: string, countries: string[]) {
  const sql = await db();
  const rows = await sql<{ url: string; title: string; feed: FeedId }[]>`
    SELECT url, title, feed FROM problem_headlines WHERE feed = ANY(${FEED_IDS}) ORDER BY said_at DESC LIMIT ${MOST_HEADLINES}`;
  const own = new Set<string>([region, ...countries]);
  const named = matcher(countries.map(countryName));
  return rows
    .filter((r) => region === WORLD || own.has(FEEDS[r.feed].about) || named.test(r.title))
    .map((r): Voice => ({ title: r.title, url: r.url, from: FEEDS[r.feed].name, weight: 0 }));
}

/* ------------------------------------------------------------------ search */

export async function findProblems(question: ProblemQuestion) {
  const countries = countriesIn(question.region) ?? [];
  const word = safeWord(question.word);
  const [figures, asks, typed] = await Promise.all([readAllFigures(), problemAsks(), word ? wordAsks(word) : null, readPapers()]);
  const headlines = await headlinesFor(question.region, countries);
  const thisYear = Number(today().slice(0, 4));
  const all = Object.fromEntries(figures.kept);
  const measured = (need: Need) => measure(need, all, countries, question.region === WORLD, thisYear);
  const voices = [...(typed?.kept.values() ?? []), ...asks.kept.values()].flat();
  return {
    ...rank(question, headlines, voices, measured),
    headlines: headlines.length,
    missing: [
      figures.failed.length && "some World Bank figures",
      asks.failed.length + (typed?.failed.length ?? 0) && "some questions people ask",
      !headlines.length && "the newspapers",
    ].filter((name): name is string => Boolean(name)),
  };
}

/* ------------------------------------------------------------------- saved */

export const PROBLEM_STATUS = { idea: "Idea", asking: "Asking people", building: "Building", launched: "Launched", dropped: "Dropped" } as const;
export type ProblemStatus = keyof typeof PROBLEM_STATUS;

export interface SavedProblem {
  id: number;
  ref: string;
  region: string;
  problem: RankedProblem;
  status: ProblemStatus;
  notes: string;
  created_at: Date;
}

export async function getSavedProblems(): Promise<SavedProblem[]> {
  const sql = await db();
  return sql<SavedProblem[]>`SELECT id, ref, region, problem, status, notes, created_at FROM problems_saved ORDER BY status = 'dropped', created_at DESC, id DESC`;
}
