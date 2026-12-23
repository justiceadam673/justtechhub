import type { Metadata } from "next";
import { PageHero } from "@/components/site/PageHero";
import { MessageForm } from "@/components/site/sections";

export const metadata: Metadata = {
  title: "Careers",
  description: "Introduce yourself to Justtechhub if you’d like to design, build or sell software with us.",
};

export default function CareersPage() {
  return (
    <>
      <PageHero
        colour="ink"
        picture="person"
        title="Fix something real."
        lede="If you design, build or sell software and you care whether it gets used, introduce yourself."
      />
      <section className="start">
        <div>
          <h2>Say hello</h2>
          <ul className="dots">
            <li>What you do best</li>
            <li>One thing you made, with a link</li>
            <li>What part of it was yours</li>
          </ul>
        </div>
        <MessageForm topic="careers" label="About you, with links to your work" />
      </section>
    </>
  );
}
