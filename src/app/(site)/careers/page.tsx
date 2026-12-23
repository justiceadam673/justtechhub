import type { Metadata } from "next";
import { PageHero } from "@/components/site/PageHero";
import { MessageForm } from "@/components/site/sections";
import { getOpenings } from "@/lib/data";
import { TEAMS } from "@/lib/teams";

export const metadata: Metadata = {
  title: "Careers in design and software",
  description: "Introduce yourself to Justtechhub if you’d like to design, build or sell software with us.",
};

export default async function CareersPage() {
  const openings = await getOpenings();
  return (
    <>
      <PageHero
        colour="ink"
        picture="person"
        title="Fix something real."
        lede="If you design, build or sell software and you care whether it gets used, introduce yourself."
      />
      {openings.length > 0 && (
        <section className="asked">
          <h2>Open jobs</h2>
          <div className="questions">
            {openings.map((o) => (
              <details key={o.id}>
                <summary>{o.title}</summary>
                <p>{[TEAMS[o.team].name, o.kind, o.location].filter(Boolean).join(", ")}</p>
                {o.description && <p style={{ whiteSpace: "pre-wrap" }}>{o.description}</p>}
              </details>
            ))}
          </div>
        </section>
      )}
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
