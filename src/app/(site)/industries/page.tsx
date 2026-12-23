import type { Metadata } from "next";
import { PageHero } from "@/components/site/PageHero";
import { ProblemFinder } from "@/components/site/ProblemFinder";
import { Invite } from "@/components/site/sections";
import { INDUSTRIES, PROBLEM_IDS, PROBLEMS } from "@/lib/offer";
import { workById } from "@/lib/work";

export const metadata: Metadata = {
  title: "Industries",
  description: "What Justtechhub would build for shops, solar companies, property, events, churches, schools and service businesses.",
};

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export default function IndustriesPage() {
  return (
    <>
      <PageHero
        colour="ink"
        picture="shop"
        title="Same problems. Different counters."
        lede="Find your kind of business and see what we would build for it."
      />
      <ProblemFinder />
      <div className="industries">
        {INDUSTRIES.map((i) => {
          const example = workById(i.example);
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
              <p>
                Try one we built:{" "}
                <a href={example.url} target="_blank" rel="noreferrer">
                  {example.name}
                </a>
              </p>
            </section>
          );
        })}
      </div>
      <Invite title="Yours isn’t here? The problem probably is." />
    </>
  );
}
