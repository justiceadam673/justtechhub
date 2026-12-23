import type { Metadata } from "next";
import { ContactLinks } from "@/components/site/ContactLinks";
import { PageHero } from "@/components/site/PageHero";
import { getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "Application received", robots: { index: false } };

export default async function ReceivedPage() {
  const settings = await getSettings();
  return (
    <>
      <PageHero colour="blue" picture="path" title="We’ve got it." lede="Thank you for applying. The next move is ours." />
      <section className="start">
        <div>
          <h2>What happens now</h2>
          <ContactLinks settings={settings} />
        </div>
        <ol className="next-steps">
          <li>We read what you sent and contact you with any questions.</li>
          <li>We agree what will be built and the price.</li>
          <li>You get a private link to your agreement, to read and sign.</li>
          <li>Your first payment arrives and work begins.</li>
        </ol>
      </section>
    </>
  );
}
