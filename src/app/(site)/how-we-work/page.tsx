import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/site/PageHero";
import { Invite } from "@/components/site/sections";
import { Steps } from "@/components/site/Steps";

export const metadata: Metadata = {
  title: "How we work",
  description: "The steps from problem to product, what we need from you, and when Justtechhub isn’t the right fit.",
};

const NEEDS = [
  ["One person who decides", "Someone who can say yes or no without asking five others first."],
  ["Honest answers", "Tell us how the work is really done today, even if it’s messy."],
  ["Your words and pictures", "Prices, photos and descriptions, or the go-ahead for us to prepare them."],
  ["Time to try it", "Use each version on your own phone and tell us what feels wrong."],
];

const NOT_US = [
  "You need it finished tomorrow.",
  "You want an exact copy of another company’s product.",
  "You want work to start before any payment.",
  "Nobody on your side has time to answer questions.",
];

export default function HowWeWorkPage() {
  return (
    <>
      <PageHero
        colour="orange"
        picture="path"
        title="No surprises, on purpose."
        lede="You know what is being built, what it costs and what happens next, before you pay for anything."
      />
      <Steps />
      <section className="needs">
        <h2>What we need from you</h2>
        <ul>
          {NEEDS.map(([title, text]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="not-us">
        <div>
          <h2>When we’re not the right fit</h2>
          <p className="lede">Better to say it here than after you’ve paid.</p>
        </div>
        <ul>
          {NOT_US.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
      <section className="aside-note">
        <h2>Paying in parts</h2>
        <p className="lede">
          70% then 30%, or 50%, 30% and 20%. <Link href="/pricing#calculator">Try it with your own figure</Link>
        </p>
      </section>
      <Invite title="Still here? Good sign." />
    </>
  );
}
