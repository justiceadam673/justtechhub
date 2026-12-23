import type { Metadata } from "next";
import { PageHero } from "@/components/site/PageHero";
import { PaymentCalculator } from "@/components/site/PaymentCalculator";
import { Invite, Packages } from "@/components/site/sections";
import { getPackages, getSettings } from "@/lib/data";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Justtechhub’s packages, two ways to pay in parts, and a calculator that shows each payment.",
};

const MOVES = [
  ["How many kinds of people use it", "A site for visitors costs less than an app with customers, staff and an owner, who each see something different."],
  ["What it connects to", "Online payment, delivery, email and other systems each add work."],
  ["What you already have", "Ready words, photos and a clear list of what you sell make a project smaller."],
  ["How much moves in", "Bringing over years of records takes longer than starting fresh."],
];

export default async function PricingPage() {
  const [packages, { currency }] = await Promise.all([getPackages(true), getSettings()]);
  return (
    <>
      <PageHero colour="sky" title="Know the price before the work." lede="Start from a package. We agree the exact price with you before you pay anything." />
      <section className="packages flush" aria-label="Packages">
        <Packages packages={packages} currency={currency} />
      </section>
      <PaymentCalculator currency={currency} />
      <section className="needs">
        <h2>What makes a price go up or down</h2>
        <ul>
          {MOVES.map(([title, text]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </section>
      <Invite title="Want a price for your own project?" action="Apply" href="/apply" />
    </>
  );
}
