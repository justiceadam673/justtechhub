import type { Metadata } from "next";
import { ContactLinks } from "@/components/site/ContactLinks";
import { PageHero } from "@/components/site/PageHero";
import { EnquiryForm, MessageForm } from "@/components/site/sections";
import { getPackages, getSettings } from "@/lib/data";
import { INDUSTRIES, PROBLEM_IDS, PROBLEMS } from "@/lib/offer";

export const metadata: Metadata = { title: "Contact our web and software developers", description: "Tell Justtechhub about your website, app or software project in Nigeria, or reach us about anything else." };

export default async function ContactPage({ searchParams }: PageProps<"/contact">) {
  const [packages, settings, query] = await Promise.all([getPackages(true), getSettings(), searchParams]);
  const chosen = packages.find((p) => String(p.id) === query.package);
  const business = INDUSTRIES.find((i) => i.id === query.business);
  const problem = PROBLEM_IDS.find((id) => id === query.problem);
  const opening = business && problem ? `I run ${business.says} and ${PROBLEMS[problem].label}.\n\n` : undefined;

  return (
    <>
      <PageHero colour="blue" picture="letter" title="What’s the problem?" lede="The messier it is, the more we want to hear it." />
      <section className="start" id="start">
        <div>
          <h2>Start a project</h2>
          <ol className="next-steps">
            <li>You send us the problem.</li>
            <li>We reply with questions, by email or phone.</li>
            <li>You get a plan and a price.</li>
            <li>You decide. Nothing is owed before that.</li>
          </ol>
          <ContactLinks settings={settings} />
        </div>
        <EnquiryForm packages={packages} chosen={chosen?.id} problem={opening} />
      </section>
      <section className="start other" id="other">
        <div>
          <h2>Anything else</h2>
          <p className="lede">Help with something we built, partnerships, press or a plain question.</p>
        </div>
        <MessageForm />
      </section>
    </>
  );
}
