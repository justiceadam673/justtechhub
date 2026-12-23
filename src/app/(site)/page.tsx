import { connection } from "next/server";
import { ActionForm } from "@/components/ActionForm";
import { Logo } from "@/components/Logo";
import { Founder } from "@/components/site/Founder";
import { Story } from "@/components/site/Story";
import { StretchWord } from "@/components/site/StretchWord";
import { getPackages, getSettings } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { sendEnquiry } from "./actions";

const STEPS = [
  ["Tell us what hurts", "Describe the problem in your own words. You don’t need to know what software you need."],
  ["Agree the plan", "We come back with what we would build, the price and your choice of payment plan."],
  ["We build", "Work starts when the first payment arrives."],
  ["It’s yours", "We hand over the finished product and you make the final payment."],
];

export default async function Home({ searchParams }: PageProps<"/">) {
  await connection();
  const [packages, settings, query] = await Promise.all([getPackages(true), getSettings(), searchParams]);
  const chosen = packages.find((p) => String(p.id) === query.package);
  const whatsapp = settings.whatsapp.replace(/\D/g, "");

  return (
    <>
      <header className="site-head">
        <a href="#top" aria-label="Justtechhub, back to top">
          <Logo />
        </a>
        <nav aria-label="Main">
          <a href="#packages">Packages</a>
          <a href="#payment">Payment</a>
          <a href="#portfolio">Portfolio</a>
          <a className="head-cta" href="#start">
            Start a project
          </a>
        </nav>
      </header>

      <main id="top">
        <Story />

        <section id="packages" className="packages">
          <h2>Pick a starting point</h2>
          <ul>
            {packages.map((p) => (
              <li key={p.id}>
                <h3>{p.name}</h3>
                <div className="package-about">
                  <p>{p.tagline}</p>
                  <ul>
                    {p.features
                      .split("\n")
                      .filter(Boolean)
                      .map((f) => (
                        <li key={f}>{f}</li>
                      ))}
                  </ul>
                </div>
                <div className="package-price">
                  {p.is_placeholder && <span className="placeholder">Placeholder</span>}
                  <strong>
                    {p.price_minor == null
                      ? "Price on request"
                      : `${p.price_from ? "From " : ""}${formatMoney(p.price_minor, settings.currency)}`}
                  </strong>
                  {p.delivery && <span>{p.delivery}</span>}
                  <a className="button" href={`/?package=${p.id}#start`}>
                    Choose {p.name}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="steps">
          <h2>From problem to product</h2>
          <ol>
            {STEPS.map(([title, text]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <Founder />

        <section id="start" className="start">
          <div>
            <h2>What’s the problem?</h2>
            <p className="lede">The messier it is, the more we want to hear it.</p>
            <ul className="contact">
              {settings.email && (
                <li>
                  <a href={`mailto:${settings.email}`}>{settings.email}</a>
                </li>
              )}
              {settings.phone && (
                <li>
                  <a href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`}>{settings.phone}</a>
                </li>
              )}
              {whatsapp && (
                <li>
                  <a href={`https://wa.me/${whatsapp}`}>Message us on WhatsApp</a>
                </li>
              )}
            </ul>
          </div>
          <ActionForm action={sendEnquiry} submit="Send it to us" pendingLabel="Sending…" resetOnSuccess>
            <label className="wide">
              The problem
              <textarea name="problem" rows={5} required minLength={10} maxLength={4000} />
            </label>
            <label>
              Your name
              <input name="name" autoComplete="name" required maxLength={120} />
            </label>
            <label>
              Business <small>optional</small>
              <input name="business" autoComplete="organization" maxLength={160} />
            </label>
            <label>
              Email
              <input name="email" type="email" autoComplete="email" maxLength={200} />
            </label>
            <label>
              Phone or WhatsApp
              <input name="phone" type="tel" autoComplete="tel" maxLength={40} />
            </label>
            <label className="wide">
              Package
              <select name="package_id" key={chosen?.id ?? 0} defaultValue={chosen?.id ?? ""}>
                <option value="">Not sure yet</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="trap" aria-hidden="true">
              Website
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
            <p className="wide fine">We use these details only to reply to you about your project.</p>
          </ActionForm>
        </section>
      </main>

      <footer className="site-foot">
        <StretchWord word="justtechhub" />
        <p>
          © {new Date().getFullYear()} {settings.company_name} · <a href="#portfolio">Founder’s portfolio</a>
        </p>
      </footer>
    </>
  );
}
