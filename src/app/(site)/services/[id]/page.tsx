import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/site/JsonLd";
import { PageHero } from "@/components/site/PageHero";
import { PostBody } from "@/components/site/PostBody";
import { Invite, PostList } from "@/components/site/sections";
import { WorkPicture } from "@/components/site/WorkPicture";
import { slugify } from "@/lib/content-kinds";
import { getPackages, getPrices, getSettings } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { SERVICES } from "@/lib/offer";
import { SERVICE_PAGES } from "@/lib/service-pages";
import { SEARCH_GUIDES } from "@/lib/search-guides";
import { getContent } from "@/lib/site-content";
import { serviceData, trailData } from "@/lib/structured-data";
import { getWork } from "@/lib/work-data";

const find = (id: string) => SERVICES.find((s) => s.id === id);

export async function generateMetadata({ params }: PageProps<"/services/[id]">): Promise<Metadata> {
  const service = find((await params).id);
  if (!service) return {};
  const { title, description } = SERVICE_PAGES[service.id];
  return { title, description };
}

export default async function ServicePage({ params }: PageProps<"/services/[id]">) {
  const service = find((await params).id);
  if (!service) notFound();
  const page = SERVICE_PAGES[service.id];
  const [packages, extras, { currency }, works, guides] = await Promise.all([
    getPackages(true),
    getPrices(),
    getSettings(),
    getWork(),
    getContent("guide"),
  ]);
  const example = works.find((w) => w.slug === service.example);
  const priced = [
    ...packages.map((p) => ({ ...p, detail: [p.tagline, p.delivery && `Takes ${p.delivery}.`].filter(Boolean).join(" ") })),
    ...extras,
  ];
  const prices = page.prices.flatMap((code) => priced.find((p) => p.code === code) ?? []);
  const reading = guides.filter((g) => SEARCH_GUIDES.some((s) => slugify(s.title) === g.slug));
  const others = SERVICES.filter((s) => s.id !== service.id);

  return (
    <>
      <JsonLd data={[serviceData({ ...service, description: page.description }), trailData(["Services", "/services"], [service.name, `/services/${service.id}`])]} />
      <PageHero colour="blue" title={page.heading} lede={page.lede}>
        <p className="service-open">
          <Link className="button" href="/apply">
            Plan it and see the price
          </Link>
        </p>
      </PageHero>
      <div className="service-page">
        <article className="prose">
          <PostBody text={page.body} />
        </article>
        <aside>
          <h2>What you get</h2>
          <ul className="dots">
            {service.gets.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          {example && (
            <Link href={`/work/${example.slug}`}>
              <WorkPicture work={example} sizes="(max-width: 899px) 90vw, 460px" />
              <span>
                <strong>{example.name}</strong> {example.what}
              </span>
            </Link>
          )}
        </aside>
      </div>
      {prices.length > 0 && (
        <section className="service-prices">
          <h2>What it costs</h2>
          <ul>
            {prices.map((p) => (
              <li key={p.code}>
                <h3>{p.name}</h3>
                <p>{p.detail}</p>
                <strong>{p.price_minor == null ? "Price on request" : `${p.price_from ? "From " : ""}${formatMoney(p.price_minor, currency)}`}</strong>
              </li>
            ))}
          </ul>
          <p>
            You pay in parts. Prices don’t include VAT.{" "}
            <Link className="more" href="/pricing">
              See every price
            </Link>
          </p>
        </section>
      )}
      <section className="asked">
        <h2>Before you ask</h2>
        <div className="questions">
          {page.questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      {reading.length > 0 && (
        <section className="reading">
          <h2>Read before you hire</h2>
          <PostList posts={reading} />
        </section>
      )}
      <nav className="service-others" aria-label="Other services">
        <h2>We also build</h2>
        <ul>
          {others.map((s) => (
            <li key={s.id}>
              <Link className="more" href={`/services/${s.id}`}>
                {s.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Invite title="Tell us what’s going wrong." />
    </>
  );
}
