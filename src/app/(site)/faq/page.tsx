import type { Metadata } from "next";
import { PageHero } from "@/components/site/PageHero";
import { Invite, Questions } from "@/components/site/sections";
import { getContent } from "@/lib/site-content";

export const metadata: Metadata = { title: "FAQ", description: "Short answers about cost, payment and getting started with Justtechhub." };

export default async function FaqPage() {
  const questions = await getContent("faq");
  return (
    <>
      <PageHero colour="blue" picture="question" title="Ask before you pay." lede="Short answers to what people want to know first." />
      <section className="asked single">
        <Questions items={questions} />
      </section>
      <Invite title="Yours isn’t here?" action="Ask us" href="/contact#other" />
    </>
  );
}
