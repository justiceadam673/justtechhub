export interface Entry {
  kind: string;
  title: string;
  text: string;
  /** Searched but not shown. */
  more: string;
  href: string;
}

const plain = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f’']/g, "")
    .toLowerCase();

/** Entries where every word starts some word of the entry. Title matches come first. */
export function search(entries: Entry[], query: string): Entry[] {
  const words = plain(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (!words.length) return [];
  const starts = (text: string, word: string) => plain(text).split(/[^\p{L}\p{N}]+/u).some((w) => w.startsWith(word));
  return entries
    .map((entry) => {
      const points = words.map((w): number => (starts(entry.title, w) ? 5 : starts(entry.text, w) ? 2 : starts(entry.more, w) ? 1 : 0));
      return { entry, score: points.includes(0) ? 0 : points.reduce((a, b) => a + b, 0) };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 30)
    .map((r) => r.entry);
}
