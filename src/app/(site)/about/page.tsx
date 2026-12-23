import type { Metadata } from "next";
import { Founder } from "@/components/site/Founder";
import { PageHero } from "@/components/site/PageHero";
import { Invite } from "@/components/site/sections";
import type { Content } from "@/lib/content-kinds";
import { getContent } from "@/lib/site-content";
import { getWork } from "@/lib/work-data";

export const metadata: Metadata = {
  title: "About our software company",
  description: "Justtechhub is a software development company in Nigeria, led by Adam Justice. We look for the problem first, then build the product that ends it.",
};

const BELIEFS = [
  ["The problem comes first", "Software is only worth building if something gets better when it exists. We ask what hurts before we ask what you want."],
  ["If staff won’t use it, it failed", "The people behind the counter decide whether a system lives. We build for their phones and their day."],
  ["Say the price out loud", "You should know what you will pay, and when, before anyone starts."],
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");

function People({ title, items }: { title: string; items: Content[] }) {
  if (!items.length) return null;
  return (
    <section className="people">
      <h2>{title}</h2>
      <ul>
        {items.map((p) => (
          <li key={p.id}>
            <span aria-hidden="true">{initials(p.title)}</span>
            <h3>{p.link ? <a href={p.link}>{p.title}</a> : p.title}</h3>
            {p.detail && <p>{p.detail}</p>}
            {p.body && <p>{p.body}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function AboutPage() {
  const [content, works] = await Promise.all([getContent("figure", "team", "partner"), getWork()]);
  const only = (kind: string) => content.filter((c) => c.kind === kind);
  const figures = only("figure");
  return (
    <>
      <PageHero
        colour="blue"
        title="We look for trouble."
        lede="Justtechhub finds the problems that cost businesses money, then builds the products that end them."
      />
      {figures.length > 0 && (
        <dl className="figures-row">
          {figures.map((f) => (
            <div key={f.id}>
              <dt>{f.detail}</dt>
              <dd>{f.title}</dd>
            </div>
          ))}
        </dl>
      )}
      <section className="beliefs">
        <h2>What we believe</h2>
        {BELIEFS.map(([title, text]) => (
          <div key={title}>
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </section>
      <Founder works={works.filter((w) => w.home)} />
      <People title="The team" items={only("team")} />
      <People title="Partners" items={only("partner")} />
      <Invite title="Got trouble? Bring it here." />
    </>
  );
}
