import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/site/PageHero";
import { ProjectForm } from "@/components/site/ProjectForm";
import { getPackages, getPrices, getSettings } from "@/lib/data";
import { today } from "@/lib/dates";

export const metadata: Metadata = {
  title: "Plan your project and see the price",
  description: "Tap your way through a short form, watch the price of your project add up and get your business plan on one page.",
};

export default async function ApplyPage({ searchParams }: PageProps<"/apply">) {
  const [packages, prices, { currency, usd_rate }, query] = await Promise.all([getPackages(true), getPrices(), getSettings(), searchParams]);
  const chosen = packages.find((p) => String(p.id) === query.package);
  return (
    <>
      <PageHero colour="orange" title="Plan it. Price it. Watch it grow." lede="Mostly tapping. At the end you get your price and your business plan on one page.">
        <p className="hero-aside">
          Only have a question? <Link href="/contact">Ask it here</Link>
        </p>
      </PageHero>
      <ProjectForm
        key={chosen?.id ?? 0}
        packages={packages}
        prices={prices}
        settings={{ currency, usd_rate }}
        chosen={chosen?.id ?? null}
        today={today()}
      />
    </>
  );
}
