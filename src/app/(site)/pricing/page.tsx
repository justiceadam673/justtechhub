import type { Metadata } from "next";
import { PageHero } from "@/components/site/PageHero";
import { PaymentCalculator } from "@/components/site/PaymentCalculator";
import { Invite, Packages } from "@/components/site/sections";
import { getPackages, getPrices, getSettings } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { PRICE_GROUPS, type PriceGroup, RUNNING_COSTS } from "@/lib/price-list";

export const metadata: Metadata = {
  title: "Website and app development prices in Nigeria",
  description: "What a website, online store or web app costs in Nigeria. Every Justtechhub package and extra with its price in naira, and a calculator that shows each payment.",
};

const EXTRAS = (Object.keys(PRICE_GROUPS) as PriceGroup[]).filter((g) => g !== "care");

export default async function PricingPage() {
  const [packages, prices, settings] = await Promise.all([getPackages(true), getPrices(), getSettings()]);
  const { currency } = settings;
  const money = (minor: number) => formatMoney(minor, currency);
  return (
    <>
      <PageHero colour="sky" title="Know the price before the work." lede="Every price is here. We agree the exact total with you before you pay anything." />
      <section className="packages flush" aria-label="Packages">
        <Packages packages={packages} settings={settings} />
      </section>
      <section className="price-extras">
        <div>
          <h2>Add only what you need</h2>
          <p className="lede">Each extra has one price. The project form adds them up for you.</p>
        </div>
        <div>
          {EXTRAS.map((group) => (
            <details key={group} name="extras">
              <summary>{PRICE_GROUPS[group]}</summary>
              <ul>
                {prices
                  .filter((p) => p.grp === group)
                  .map((p) => (
                    <li key={p.code}>
                      <strong>{p.name}</strong>
                      <b>
                        {p.price_from && "From "}
                        {money(p.price_minor)}
                      </b>
                      <p>{p.detail}</p>
                    </li>
                  ))}
              </ul>
            </details>
          ))}
        </div>
      </section>
      <PaymentCalculator currency={currency} />
      <section className="price-after">
        <h2>After launch</h2>
        <p className="lede">Faults are fixed free for 30 days. After that, we can keep looking after it.</p>
        <ul className="care-cards">
          {prices
            .filter((p) => p.grp === "care")
            .map((p) => (
              <li key={p.code}>
                <h3>{p.name}</h3>
                <strong>{money(p.price_minor)}</strong> a month
                <p>{p.detail}</p>
              </li>
            ))}
        </ul>
        <h3>What you pay other companies</h3>
        <p>We don’t add anything to these. They are estimates, and each company sets its own price.</p>
        <table>
          <tbody>
            {RUNNING_COSTS.map((c) => (
              <tr key={c.name}>
                <td>{c.name}</td>
                <td>
                  {formatMoney(c.low, "NGN")} to {formatMoney(c.high, "NGN")} {c.per}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="fine">Prices on this page don’t include VAT.</p>
      </section>
      <Invite title="Want the price of your own project?" action="Add it up" href="/apply" />
    </>
  );
}
