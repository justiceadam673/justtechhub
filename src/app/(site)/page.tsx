import type { Metadata } from "next";
import Link from "next/link";
import { ContactLinks } from "@/components/site/ContactLinks";
import { Founder } from "@/components/site/Founder";
import { ProblemFinder } from "@/components/site/ProblemFinder";
import { JsonLd } from "@/components/site/JsonLd";
import { EnquiryForm, Packages, PostList, Questions, Reviews } from "@/components/site/sections";
import { Steps } from "@/components/site/Steps";
import { Story } from "@/components/site/Story";
import { getPackages, getSettings } from "@/lib/data";
import { getContent } from "@/lib/site-content";
import { getWork } from "@/lib/work-data";
import { companyData } from "@/lib/structured-data";

export const metadata: Metadata = {
  title: { absolute: "Website and software developers in Nigeria | Justtechhub" },
  description:
    "Justtechhub is a software company in Nigeria. We design and build websites, online stores, web apps and business software, with prices in naira you can see first.",
};

export default async function Home() {
  const [packages, settings, content, works] = await Promise.all([
    getPackages(true),
    getSettings(),
    getContent("client", "review", "guide", "faq"),
    getWork(),
  ]);
  const only = (kind: string) => content.filter((c) => c.kind === kind);
  const clients = only("client");
  const guides = only("guide").slice(0, 3);
  const questions = only("faq").slice(0, 4);

  return (
    <>
      <JsonLd data={companyData(settings)} />
      <Story />

      {clients.length > 0 && (
        <section className="client-names" aria-label="Clients">
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1}>
              {clients.map((c) => (
                <li key={c.id}>{c.link && copy === 0 ? <a href={c.link}>{c.title}</a> : c.title}</li>
              ))}
            </ul>
          ))}
        </section>
      )}

      <ProblemFinder works={works} />

      <section id="packages" className="packages">
        <h2>Pick a starting point</h2>
        <Packages packages={packages} settings={settings} />
      </section>

      <Steps />
      <Reviews reviews={only("review").slice(0, 3)} />
      <Founder works={works.filter((w) => w.home)} />

      {guides.length > 0 && (
        <section className="reading">
          <h2>Before you hire anyone</h2>
          <PostList posts={guides} />
          <Link href="/insights" className="more">
            All guides and news
          </Link>
        </section>
      )}

      {questions.length > 0 && (
        <section className="asked">
          <h2>Good questions</h2>
          <div>
            <Questions items={questions} />
            <Link href="/faq" className="more">
              All questions
            </Link>
          </div>
        </section>
      )}

      <section id="start" className="start">
        <div>
          <h2>What’s the problem?</h2>
          <p className="lede">The messier it is, the more we want to hear it.</p>
          <ContactLinks settings={settings} />
        </div>
        <EnquiryForm packages={packages} />
      </section>
    </>
  );
}
