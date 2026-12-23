import type { Metadata } from "next";
import { PageHero } from "@/components/site/PageHero";
import { Invite, Questions } from "@/components/site/sections";
import { getContent } from "@/lib/site-content";

export const metadata: Metadata = { title: "Questions about cost, payment and timing", description: "Short answers about what software costs, how you pay, how long it takes and who owns it when it is finished." };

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
