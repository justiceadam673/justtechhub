import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin/PrintButton";
import { Logo } from "@/components/Logo";
import { CanvasSheet } from "@/components/site/CanvasSheet";
import { ClearDraft } from "@/components/site/ClearDraft";
import { ContactLinks } from "@/components/site/ContactLinks";
import { PageHero } from "@/components/site/PageHero";
import { agreementPath } from "@/lib/agreement-data";
import { readApplication } from "@/lib/application-data";
import { buildCanvas } from "@/lib/canvas";
import { getSettings } from "@/lib/data";
import { formatDate, today } from "@/lib/dates";
import { formatMoney, inDollars } from "@/lib/money";
import { PLANS, splitPrice } from "@/lib/plans";

export const metadata: Metadata = { title: "Your project plan", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function PlanPage({ params }: PageProps<"/plan/[token]">) {
  const { token } = await params;
  const [application, settings] = await Promise.all([readApplication(token), getSettings()]);
  if (!application) notFound();
  const { answers, quote, currency, discount_minor, created_at } = application;
  const amounts = splitPrice(quote.total_minor, answers.plan);
  const show = (minor: number) => formatMoney(minor, currency);
  const dollars = inDollars(quote.total_minor, { ...settings, currency });

  return (
    <div className="plan-page">
      <ClearDraft />
      <PageHero
        colour="blue"
        title={`${answers.business}, here’s your plan.`}
        lede="We have your answers. We’ll check the details, then contact you to agree the final price."
      />

      <div className="agreement-sheet">
        <article className="agreement">
          <header>
            <Logo />
            <p>{formatDate(today(created_at))}</p>
          </header>
          <h1>
            {quote.from && "From "}
            {show(quote.total_minor)}
          </h1>
          <p>
            {dollars && `About ${dollars}. `}
            This is an estimate, not a final offer. Prices don’t include VAT.
            {quote.guessed && ` You asked us to choose, so we started from ${quote.package_name}.`}
          </p>
          <table>
            <tbody>
              {quote.lines.map((l) => (
                <tr key={l.code}>
                  <td>
                    {l.name}
                    {l.quantity > 1 && ` × ${l.quantity}`}
                    <br />
                    <small>{l.detail}</small>
                  </td>
                  <td>{l.amount_minor ? show(l.amount_minor) : "Included"}</td>
                </tr>
              ))}
              {quote.rush_minor > 0 && (
                <tr>
                  <td>Finishing in half the usual time</td>
                  <td>{show(quote.rush_minor)}</td>
                </tr>
              )}
              {quote.upfront_minor > 0 && (
                <tr>
                  <td>5% off for paying all at once</td>
                  <td>−{show(quote.upfront_minor)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td>Your estimate</td>
                <td>{show(quote.total_minor)}</td>
              </tr>
            </tfoot>
          </table>
          {discount_minor && (
            <p>
              <strong>You asked for a discount,</strong> to pay {show(quote.total_minor - discount_minor)}. We’ll answer when we contact you.
            </p>
          )}

          <h2>How you’d pay</h2>
          <table>
            <tbody>
              {PLANS[answers.plan].parts.map((part, i) => (
                <tr key={part.label}>
                  <td>
                    {part.label} <small>{part.percent}%</small>
                  </td>
                  <td>{show(amounts[i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {quote.delivery && !answers.rush && <p>Usual time for {quote.package_name}: {quote.delivery}. Large extras can add 1 to 3 weeks.</p>}
          {quote.care && (
            <p>
              After launch, {quote.care.name.toLowerCase()} is {show(quote.care.amount_minor)} a month.
            </p>
          )}
        </article>
      </div>

      <section className="canvas-section">
        <h2>Your business on one page</h2>
        <p className="lede">
          This is a Business Model Canvas. We filled it in from your answers. Notes with a dashed edge are our suggestions, so tell us if one is wrong.
        </p>
        <CanvasSheet canvas={buildCanvas(answers)} />
        <div className="agreement-tools">
          <PrintButton />
          <p>Keep this page’s address to come back to your plan. Anyone who has it can read it.</p>
        </div>
      </section>

      <section className="start">
        <div>
          <h2>{application.agreement ? "Your agreement is ready" : "What happens now"}</h2>
          <ContactLinks settings={settings} />
        </div>
        {application.agreement ? (
          <p>
            <Link className="button" href={agreementPath(application.agreement)}>
              Read and sign it
            </Link>
          </p>
        ) : (
          <ol className="next-steps">
            <li>We read your answers and contact you with any questions.</li>
            <li>We agree the final price together.</li>
            <li>You get an agreement to read and sign online.</li>
            <li>Your first payment arrives and work begins.</li>
          </ol>
        )}
      </section>
    </div>
  );
}
