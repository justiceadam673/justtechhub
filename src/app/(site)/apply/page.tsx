import type { Metadata } from "next";
import Link from "next/link";
import { ApplyForm } from "@/components/site/ApplyForm";
import { PageHero } from "@/components/site/PageHero";
import { getPackages, getSettings } from "@/lib/data";
import { today } from "@/lib/dates";

export const metadata: Metadata = {
  title: "Apply",
  description: "Choose a Justtechhub package and a payment plan, tell us about the project and sign your agreement online.",
};

export default async function ApplyPage({ searchParams }: PageProps<"/apply">) {
  const [packages, settings, query] = await Promise.all([getPackages(true), getSettings(), searchParams]);
  const chosen = packages.find((p) => String(p.id) === query.package);
  return (
    <>
      <PageHero colour="orange" picture="letter" title="Let’s make it official." lede="Choose what you need and how you’ll pay. Then sign your agreement online." />
      <section className="start apply">
        <div>
          <h2>From here to started</h2>
          <ol className="next-steps">
            <li>You fill in this form.</li>
            <li>You read the agreement and sign it on your phone or computer.</li>
            <li>We accept it, and we both have the same signed copy.</li>
            <li>Your first payment arrives and work begins.</li>
          </ol>
          <p className="fine">
            Only have a question? <Link href="/contact">Ask it here</Link>
          </p>
        </div>
        <ApplyForm
          key={chosen?.id ?? 0}
          packages={packages}
          currency={settings.currency}
          chosen={chosen?.id}
          signsNow={Boolean(settings.agreement_terms)}
          today={today()}
        />
      </section>
    </>
  );
}
