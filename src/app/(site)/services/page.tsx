import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/site/PageHero";
import { Invite } from "@/components/site/sections";
import { WorkPicture } from "@/components/site/WorkPicture";
import { getPackages, getPrices, getSettings } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { SERVICES } from "@/lib/offer";
import { getWork } from "@/lib/work-data";

export const metadata: Metadata = {
  title: "Web and software development services",
  description: "Website design, online stores, web apps, business software and automation from a software company in Nigeria. See what each includes and where prices start.",
};

export default async function ServicesPage() {
  const [packages, prices, { currency }, works] = await Promise.all([getPackages(true), getPrices(), getSettings(), getWork()]);
  return (
    <>
      <PageHero
        colour="blue"
        picture="code"
        title="Five things we build. One reason to build them."
        lede="Every one starts with a problem that costs you time, money or customers."
      />
      <div className="deck">
        {SERVICES.map((s) => {
          const example = works.find((w) => w.slug === s.example);
          const price = [...packages, ...prices].find((p) => p.code === s.price)?.price_minor;
          return (
            <section key={s.id} id={s.id}>
              <div>
                <h2>{s.name}</h2>
                <p className="lede">{s.line}</p>
                <ul className="dots">
                  {s.gets.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
                {price && <p className="service-price">From {formatMoney(price, currency)}</p>}
                <p className="service-links">
                  <Link className="button" href="/apply">
                    Start a project
                  </Link>
                  <Link className="more" href={`/services/${s.id}`}>
                    More on {s.name.toLowerCase()}
                  </Link>
                </p>
              </div>
              {example && (
                <Link href={`/work/${example.slug}`}>
                  <WorkPicture work={example} sizes="(max-width: 899px) 90vw, 46vw" />
                  <span>
                    <strong>{example.name}</strong> {example.what}
                  </span>
                </Link>
              )}
            </section>
          );
        })}
      </div>
      <Invite title="Not sure which one you need? Tell us what’s wrong." />
    </>
  );
}
