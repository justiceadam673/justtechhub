import assert from "node:assert/strict";
import { test } from "node:test";
import { FEEDS } from "../src/lib/problem-feeds.ts";
import { KNOWN_PROBLEMS } from "../src/lib/problem-list.ts";
import { type Figures, matcher, measure, pressing, rank, readFeed, readFigures, readHackerNews, readStack, safeWord, type Voice } from "../src/lib/problem-search.ts";

const headline = (title: string): Voice => ({ title, url: `https://example.com/${encodeURIComponent(title)}`, from: "Paper", weight: 0 });
const ask = (title: string, weight: number): Voice => ({ ...headline(title), from: "Forum", weight });
const everything = { topic: null, word: "" };

test("words match whole words, and a star any ending", () => {
  const test = matcher(["rent", "flood*", "out-of-school", "driver’s licen*"]);
  for (const yes of ["Rent rises again", "Flooding in Kogi", "Out of school children", "New driver's licence"]) assert.ok(test.test(yes), yes);
  for (const no of ["Current affairs", "Parents protest", "Rental"]) assert.ok(!test.test(no), no);
});

test("figures count the people who have the problem", () => {
  const figures: Figures = { X: { NG: { value: 62.5, year: 2024 }, GH: { value: 90, year: 2005 }, "1W": { value: 92, year: 2024 } } };
  const need = { code: "X", counts: "without" as const, says: "" };
  assert.equal(measure(need, figures, ["NG"], false, 2026)?.outOf100, 38);
  assert.equal(measure(need, figures, ["GH"], false, 2026), null, "too old");
  assert.equal(measure(need, figures, ["NG", "GH"], true, 2026)?.outOf100, 8);
  assert.equal(measure(need, figures, ["NG", "GH"], false, 2026), null, "too few countries for a middle one");
  const five = { X: Object.fromEntries([10, 20, 30, 40, 50].map((value, i) => [`C${i}`, { value, year: 2024 }])) };
  const middle = measure({ code: "X", says: "" }, five, Object.keys(five.X), false, 2026);
  assert.deepEqual([middle?.outOf100, middle?.middle], [30, true]);
});

test("the score stays between 0 and 100 and rises with each kind of proof", () => {
  const loudest = { headlines: 40, asks: 900 };
  assert.equal(pressing(100, 40, 900, loudest), 100);
  assert.equal(pressing(null, 0, 0, loudest), 0);
  assert.ok(pressing(50, 3, 0, loudest) > pressing(50, 0, 0, loudest));
  assert.ok(pressing(50, 3, 20, loudest) > pressing(50, 3, 0, loudest));
});

test("headlines and questions go to their problem, and the same story counts once", () => {
  const news = ["National grid collapses again", "National Grid Collapses Again!", "Blackout in Kano", "Tenants protest over annual rent"].map(headline);
  const { problems } = rank(everything, news, [ask("Is my landlord allowed to do this?", 50)], () => null);
  assert.deepEqual(problems.map((p) => [p.ref, p.headlines, p.questions]), [
    ["rent", 1, 1],
    ["outages", 2, 0],
  ]);
});

test("a problem keeps its score when a topic is chosen", () => {
  const news = ["Blackout in Kano", "Blackout in Jos", "Tenants protest"].map(headline);
  const score = (topic: "energy" | null) => rank({ topic, word: "" }, news, [], () => null).problems.find((p) => p.ref === "outages")?.score;
  assert.equal(score("energy"), score(null));
  assert.deepEqual(rank({ topic: "housing", word: "" }, news, [], () => null).problems.map((p) => p.ref), ["rent"]);
});

test("a word that fits no known problem still gets a suggestion", () => {
  const { problems, others } = rank({ topic: null, word: "laundry" }, [headline("Laundry prices double in Lagos"), headline("Blackout in Kano")], [ask("My laundry day", 3)], () => null);
  assert.deepEqual(problems.map((p) => p.title), ["Laundry: it costs more than people can pay"]);
  assert.match(problems[0].build, /laundry/);
  assert.deepEqual(others.map((v) => v.title), ["My laundry day"]);
});

test("what someone types can't change the search", () => {
  assert.equal(safeWord(' rent" OR (x) [a-z]+ '), "rent OR x a z");
  assert.doesNotThrow(() => rank({ topic: null, word: "((" }, [], [], () => null));
});

test("feeds of both kinds are read, and only web links get through", () => {
  const rss = `<rss><channel><title>Paper</title><item><title><![CDATA[Traders &#8216;stranded&#8217; &amp; waiting]]></title><link>https://a.ng/1</link><pubDate>Mon, 28 Dec 2026 13:00:00 +0000</pubDate></item>
    <item><title>Bad</title><link>javascript:alert(1)</link><pubDate>Mon, 28 Dec 2026 13:00:00 +0000</pubDate></item></channel></rss>`;
  assert.deepEqual(readFeed(rss).map((h) => [h.title, h.url]), [["Traders 'stranded' & waiting", "https://a.ng/1"]]);
  const atom = `<feed><entry><published>2026-12-28T08:00:00Z</published><link rel="alternate" type="text/html" href="https://b.com/2"/><title>Corn waste</title></entry></feed>`;
  assert.deepEqual(readFeed(atom).map((h) => h.url), ["https://b.com/2"]);
});

test("answers from the question sites and the World Bank are read", () => {
  const hits = [
    { objectID: "1", title: "Ask HN: Is there a tool for this?", points: 10, num_comments: 5 },
    { objectID: "2", title: "Ask HN: Who is hiring? (May 2026)", points: 900, num_comments: 900 },
  ];
  assert.deepEqual(readHackerNews({ hits }).map((v) => [v.title, v.weight]), [["Is there a tool for this?", 15]]);
  assert.deepEqual(readStack({ items: [{ title: "Can&#39;t pay", link: "https://money.stackexchange.com/q/1", score: -2, answer_count: 3 }] }, "money").map((v) => [v.title, v.weight]), [["Can't pay", 3]]);
  assert.deepEqual(readFigures([{}, [{ country: { id: "NG" }, date: "2024", value: 5 }, { country: { id: "GH" }, date: "2024", value: null }]]), { NG: { value: 5, year: 2024 } });
  assert.deepEqual(readFigures([{ message: [] }]), {});
});

test("every problem has its own name, and every paper a web address", () => {
  assert.equal(new Set(KNOWN_PROBLEMS.map((p) => p.id)).size, KNOWN_PROBLEMS.length);
  for (const feed of Object.values(FEEDS)) assert.match(feed.url, /^https:\/\//);
});
