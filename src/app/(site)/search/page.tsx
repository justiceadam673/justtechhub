import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { PageHero } from "@/components/site/PageHero";
import { getPackages } from "@/lib/data";
import { INDUSTRIES, PAGES, SERVICES } from "@/lib/offer";
import { type Entry, search } from "@/lib/search";
import { getContent } from "@/lib/site-content";
import { getWork } from "@/lib/work-data";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const { q } = await searchParams;
  const query = (typeof q === "string" ? q : "").trim().slice(0, 100);
  const [packages, content, works] = await Promise.all([getPackages(true), getContent("guide", "news", "faq"), getWork()]);
  const entries: Entry[] = [
    ...PAGES.map((p) => ({ kind: "Page", title: p.name, text: p.about, more: "", href: p.href })),
    ...SERVICES.map((s) => ({ kind: "Service", title: s.name, text: s.line, more: s.gets.join(" "), href: `/services/${s.id}` })),
    ...INDUSTRIES.map((i) => ({
      kind: "Industry",
      title: i.name,
      text: i.build.found,
      more: Object.values(i.build).join(" "),
      href: `/industries#${i.id}`,
    })),
    ...packages.map((p) => ({ kind: "Package", title: p.name, text: p.tagline, more: p.features, href: "/pricing" })),
    ...works.map((w) => ({ kind: "Portfolio", title: w.name, text: w.what, more: `${w.does} ${w.story}`, href: `/work/${w.slug}` })),
    ...content.map((c) =>
      c.kind === "faq"
        ? { kind: "Question", title: c.title, text: c.body, more: "", href: "/faq" }
        : { kind: c.kind === "news" ? "News" : "Guide", title: c.title, text: c.detail, more: c.body, href: `/insights/${c.slug}` },
    ),
  ];
  const results = search(entries, query);

  return (
    <>
      <PageHero colour="ink" title="Search">
        <Form action="/search" className="search-form">
          <input name="q" type="search" aria-label="Search this site" defaultValue={query} key={query} autoFocus maxLength={100} />
          <button className="button">Search</button>
        </Form>
      </PageHero>
      <section className="results" aria-live="polite">
        {query && !results.length && (
          <p className="lede">
            Nothing matches “{query}”. Try one word, or <Link href="/contact#other">ask us</Link>.
          </p>
        )}
        <ul>
          {results.map((r) => (
            <li key={r.kind + r.title}>
              <Link href={r.href}>
                <span>{r.kind}</span>
                <strong>{r.title}</strong>
                <p>{r.text}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
