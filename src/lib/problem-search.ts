import { type Idea, KNOWN_PROBLEMS, type KnownProblem, type Need, PATTERNS, TOPIC_IDS, type TopicId } from "./problem-list.ts";

/** A headline, or a question someone asked in public. */
export interface Voice {
  title: string;
  url: string;
  /** Who said it: a newspaper's site or the place where it was asked. */
  from: string;
  /** Votes and answers together. Headlines have none. */
  weight: number;
}

/** The newest figure of a country. */
export interface Figure {
  value: number;
  year: number;
}

/** World Bank figures by indicator, then by country. */
export type Figures = Record<string, Record<string, Figure>>;

export interface RankedProblem extends Idea {
  ref: string;
  title: string;
  who: string;
  topic: TopicId | null;
  /** 0 to 100. */
  score: number;
  need: { outOf100: number; says: string; year: number; middle: boolean; code: string } | null;
  headlines: number;
  questions: number;
  /** The best of each, to read. */
  news: Voice[];
  asks: Voice[];
  price: string;
  kind: KnownProblem["kind"] | null;
}

export interface ProblemQuestion {
  /** A country code, a continent or the world. */
  region: string;
  topic: TopicId | null;
  word: string;
}

/* ---------------------------------------------------------------- matching */

const escape = (text: string) => text.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
const tidy = (text: string) => text.replace(/[‘’`´]/g, "'").replace(/\s+/g, " ").trim();

/** One test for a list of words. A star stands for any ending. */
export function matcher(words: readonly string[]): RegExp {
  const parts = words.map((w) => escape(tidy(w)).replace(/\*/g, "[\\p{L}]*").replace(/[ -]/g, "[\\s-]+"));
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${parts.join("|")})(?![\\p{L}\\p{N}])`, "iu");
}

const PROBLEM_TESTS = KNOWN_PROBLEMS.map((problem) => ({
  problem,
  said: matcher(problem.words),
  asked: problem.asked && matcher(problem.asked.words.map((w) => `${w}*`)),
}));
const PATTERN_TESTS = PATTERNS.map((pattern) => ({ pattern, test: matcher(pattern.words) }));

/** The same story often runs on many sites, and one site repeats itself. */
export function withoutRepeats(voices: Voice[]): Voice[] {
  const seen = new Set<string>();
  return voices.filter((v) => {
    const key = tidy(v.title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().slice(0, 60);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/* ------------------------------------------------------------------ figures */

const OLDEST_YEARS = 12;
/** A middle value for a continent needs figures from this many countries. */
const FEWEST_COUNTRIES = 5;

/** How many out of 100 have the problem in one country, the whole world or, for a continent, its middle country. */
export function measure(need: Need, figures: Figures, countries: string[], isWorld: boolean, thisYear: number): RankedProblem["need"] {
  const all = figures[need.code];
  if (!all) return null;
  const recent = (code: string) => (all[code] && all[code].year >= thisYear - OLDEST_YEARS ? all[code] : null);
  const own = isWorld ? recent("1W") : countries.length === 1 ? recent(countries[0]) : null;
  const known = own ? [own] : countries.flatMap((c) => recent(c) ?? []).sort((a, b) => a.value - b.value);
  if (!known.length || (!own && known.length < FEWEST_COUNTRIES)) return null;
  const { value, year } = known[Math.floor(known.length / 2)];
  const share = need.counts === "without" ? 100 - value : value;
  return { outOf100: Math.round(Math.min(100, Math.max(0, share))), says: need.says, year, middle: !own, code: need.code };
}

/* ------------------------------------------------------------------ ranking */

/** What each kind of proof can add to the score. */
export const WEIGHTS = { need: 50, news: 30, asks: 20 } as const;
/** The problem most spoken about gets all the points for that, as long as it is spoken about this much. */
const FULL_NEWS = 15;
const FULL_ASKS = 500;

const share = (amount: number, full: number) => Math.min(1, Math.log1p(amount) / Math.log1p(full));

export interface Loudest {
  headlines: number;
  asks: number;
}

export const pressing = (outOf100: number | null, headlines: number, askWeight: number, loudest: Loudest) =>
  Math.round(
    ((outOf100 ?? 0) / 100) * WEIGHTS.need +
      share(headlines, Math.max(FULL_NEWS, loudest.headlines)) * WEIGHTS.news +
      share(askWeight, Math.max(FULL_ASKS, loudest.asks)) * WEIGHTS.asks,
  );

const SHOWN = 3;
const total = (voices: Voice[]) => voices.reduce((sum, v) => sum + v.weight, 0);
const best = (voices: Voice[], most = voices.length) => [...voices].sort((a, b) => b.weight - a.weight).slice(0, most);

/**
 * Puts each headline and question with the problems it speaks about, and ranks those problems.
 * A problem has the same score whichever topic or word it is found by. What speaks of the word but fits no problem is given back in `others`.
 */
export function rank(
  { topic, word }: Pick<ProblemQuestion, "topic" | "word">,
  news: Voice[],
  asks: Voice[],
  measured: (need: Need) => RankedProblem["need"],
): { problems: RankedProblem[]; others: Voice[] } {
  const headlines = withoutRepeats(news);
  const questions = withoutRepeats(asks);
  const about = safeWord(word);
  const wanted = about ? matcher([`${about}*`]) : null;
  const isWanted = (text: string) => !wanted || wanted.test(tidy(text));
  const wantedFirst = (voices: Voice[]) => [...voices].sort((a, b) => Number(isWanted(b.title)) - Number(isWanted(a.title)));
  const placed = new Set<Voice>();
  const take = (voices: Voice[], test: RegExp) => {
    const own = voices.filter((v) => test.test(tidy(v.title)));
    for (const v of own) placed.add(v);
    return own;
  };

  const all = PROBLEM_TESTS.map(({ problem, said, asked }) => ({ problem, own: { news: take(headlines, said), asks: asked ? take(questions, asked) : [] } }));
  const loudest = { headlines: Math.max(...all.map(({ own }) => own.news.length)), asks: Math.max(...all.map(({ own }) => total(own.asks))) };

  const known = all.flatMap(({ problem, own }) => {
    if (topic && problem.topic !== topic) return [];
    const said = [...own.news, ...own.asks];
    // One stray mention of the word isn't enough.
    if (!isWanted([problem.title, problem.who, ...problem.words].join(" ")) && said.filter((v) => isWanted(v.title)).length < 2) return [];
    const need = problem.need ? measured(problem.need) : null;
    if (!need && !said.length) return [];
    // What was searched for is shown first.
    const shown = wanted ? { news: wantedFirst(own.news), asks: wantedFirst(best(own.asks)) } : { news: own.news, asks: best(own.asks) };
    return [ranked(problem.id, problem.title, problem.who, problem.topic, problem, need, shown, loudest, problem.price, problem.kind ?? null)];
  });

  const left = (voices: Voice[]) => voices.filter((v) => !placed.has(v) && isWanted(v.title));
  const name = about && about[0].toUpperCase() + about.slice(1);
  const extra = !about
    ? []
    : PATTERN_TESTS.flatMap(({ pattern, test }) => {
        const own = { news: take(left(headlines), test), asks: best(take(left(questions), test)) };
        if (!own.news.length && !own.asks.length) return [];
        const ref = `${pattern.id}:${about.toLowerCase()}`;
        return [ranked(ref, pattern.title(name), `Anyone who deals with ${about}`, null, pattern.idea(about), null, own, loudest, "P6", null)];
      });

  return {
    problems: [...known, ...extra].sort((a, b) => b.score - a.score || b.headlines - a.headlines || a.title.localeCompare(b.title)),
    others: about ? [...best(left(questions), 12), ...left(headlines).slice(0, 12)] : [],
  };
}

function ranked(
  ref: string,
  title: string,
  who: string,
  topic: TopicId | null,
  { build, first, earns }: Idea,
  need: RankedProblem["need"],
  own: { news: Voice[]; asks: Voice[] },
  loudest: Loudest,
  price: string,
  kind: RankedProblem["kind"],
): RankedProblem {
  return {
    ref,
    title,
    who,
    topic,
    build,
    first,
    earns,
    need,
    score: pressing(need?.outOf100 ?? null, own.news.length, total(own.asks), loudest),
    headlines: own.news.length,
    questions: own.asks.length,
    news: own.news.slice(0, SHOWN),
    asks: own.asks.slice(0, SHOWN),
    price,
    kind,
  };
}

/* ------------------------------------------------------------------ sources */

/** Only letters, digits and spaces, so what someone types can't change the query around it. */
export const safeWord = (word: string) =>
  word
    .replace(/[^\p{L}\p{N} ]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

export const hackerNewsUrl = (words: string, since: number) =>
  `https://hn.algolia.com/api/v1/search?${new URLSearchParams({
    query: words,
    tags: "ask_hn",
    restrictSearchableAttributes: "title",
    numericFilters: `created_at_i>${since},num_comments>2`,
    hitsPerPage: "20",
  })}`;

export const stackUrl = (site: string, words: string) =>
  `https://api.stackexchange.com/2.3/search/advanced?${new URLSearchParams({ site, title: words, order: "desc", sort: "votes", pagesize: "20" })}`;

export const figureUrl = (code: string) => `https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&mrnev=1&per_page=400`;

const WORD_SITES = ["money", "workplace"];

/** What to ask for a problem in the list, or for a word someone typed. */
export function asksFor(what: { problem: KnownProblem } | { word: string }): { hacker: string[]; stack: [site: string, words: string][] } {
  if ("word" in what) return { hacker: [what.word], stack: WORD_SITES.map((site) => [site, what.word]) };
  const { words = [], site } = what.problem.asked ?? {};
  return { hacker: words, stack: site ? [[site, words[0]]] : [] };
}

/** Monthly job threads, which are posts of a kind and not questions. */
const JOB_THREAD = /^(who is hiring|who wants to be hired|freelancer\? seeking)/i;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const letter = (code: number) => (code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "");
const decode = (text: string) =>
  text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (whole, hex, number, name) =>
    hex ? letter(parseInt(hex, 16)) : number ? letter(Number(number)) : (ENTITIES[name.toLowerCase()] ?? whole),
  );
const readable = (text: unknown) => tidy(decode(String(text ?? "")));
/** Links come from outside, so only web addresses get through. */
const webAddress = (url: unknown) => (typeof url === "string" && /^https?:\/\//.test(url) ? url : null);

export interface Headline {
  url: string;
  title: string;
  at: Date;
}

/** Reads the headlines from a newspaper's RSS or Atom feed. */
export function readFeed(xml: string): Headline[] {
  return [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/g)].flatMap(([item]) => {
    const inside = (tag: string) => item.match(new RegExp(`<${tag}(?:\\s[^>]*)?>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</${tag}>`))?.[1];
    const url = webAddress(decode(inside("link") ?? item.match(/<link[^>]*\shref="([^"]+)"/)?.[1] ?? "").trim());
    const title = readable(inside("title")).slice(0, 300);
    const at = new Date(inside("pubDate") ?? inside("published") ?? inside("updated") ?? "");
    return url && title && !Number.isNaN(at.getTime()) ? [{ url, title, at }] : [];
  });
}

export function readHackerNews(answer: { hits?: { objectID: string; title?: string; points?: number | null; num_comments?: number | null }[] }): Voice[] {
  return (answer.hits ?? []).flatMap((h) => {
    const title = readable(h.title).replace(/^Ask HN:\s*/i, "");
    return title && !JOB_THREAD.test(title) ? [{ title, url: `https://news.ycombinator.com/item?id=${encodeURIComponent(h.objectID)}`, from: "Hacker News", weight: (h.points ?? 0) + (h.num_comments ?? 0) }] : [];
  });
}

export function readStack(answer: { items?: { title?: string; link?: string; score?: number; answer_count?: number }[] }, site: string): Voice[] {
  return (answer.items ?? []).flatMap((q) => {
    const url = webAddress(q.link);
    const title = readable(q.title);
    return url && title ? [{ title, url, from: `Stack Exchange, ${site}`, weight: Math.max(0, q.score ?? 0) + (q.answer_count ?? 0) }] : [];
  });
}

export function readFigures(answer: unknown): Record<string, Figure> {
  const rows = Array.isArray(answer) && Array.isArray(answer[1]) ? (answer[1] as { country?: { id?: string }; date?: string; value?: number | null }[]) : [];
  return Object.fromEntries(
    rows.flatMap((r) => (r.country?.id && typeof r.value === "number" && Number(r.date) ? [[r.country.id, { value: r.value, year: Number(r.date) }]] : [])),
  );
}

export const FIGURE_CODES = [...new Set(KNOWN_PROBLEMS.flatMap((p) => p.need?.code ?? []))];
export const topicOf = (text: string): TopicId | null => TOPIC_IDS.find((id) => id === text) ?? null;

/* ------------------------------------------------------------ looking further */

const google = (query: string) => `https://www.google.com/search?q=${encodeURIComponent(query)}`;
const FORUMS = { Nairaland: "nairaland.com", Reddit: "reddit.com", Quora: "quora.com", X: "x.com" } as const;

/** These places don't let a site like this search them, so each opens a Google search in the reader's own browser. */
export const lookFurther = (about: string, place: string): [name: string, url: string][] =>
  Object.entries(FORUMS).map(([name, site]) => [name, google([`site:${site}`, about, place && `"${place}"`].filter(Boolean).join(" "))]);

export const existingSolutions = (about: string, place: string) => google([about, "app OR software OR startup", place].filter(Boolean).join(" "));

/** Guesses to test with people, for a word nobody has written about in what was read. */
export const guesses = (word: string) => {
  const about = safeWord(word);
  return about ? PATTERNS.slice(0, 4).map((p) => ({ title: p.title(about[0].toUpperCase() + about.slice(1)), ...p.idea(about) })) : [];
};
