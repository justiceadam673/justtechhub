import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/site/PageHero";
import { ProblemFinder } from "@/components/site/ProblemFinder";
import { Invite } from "@/components/site/sections";
import { INDUSTRIES, PROBLEM_IDS, PROBLEMS } from "@/lib/offer";
import { getWork } from "@/lib/work-data";

export const metadata: Metadata = {
  title: "Software for shops, schools, churches and property",
  description: "Websites and software for shops, solar companies, property, events, churches, schools and service businesses in Nigeria.",
};

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export default async function IndustriesPage() {
  const works = await getWork();
  return (
    <>
      <PageHero
        colour="ink"
        picture="shop"
        title="Same problems. Different counters."
        lede="Find your kind of business and see what we would build for it."
      />
      <ProblemFinder works={works} />
      <div className="industries">
        {INDUSTRIES.map((i) => {
          const example = works.find((w) => w.slug === i.example);
          return (
            <section key={i.id} id={i.id}>
              <h2>{i.name}</h2>
              <dl>
                {PROBLEM_IDS.map((p) => (
                  <div key={p}>
                    <dt>{sentence(PROBLEMS[p].label)}</dt>
                    <dd>{i.build[p]}</dd>
                  </div>
                ))}
              </dl>
              {example && (
                <p>
                  See one we built: <Link href={`/work/${example.slug}`}>{example.name}</Link>
                </p>
              )}
            </section>
          );
        })}
      </div>
      <Invite title="Yours isn’t here? The problem probably is." />
    </>
  );
}
