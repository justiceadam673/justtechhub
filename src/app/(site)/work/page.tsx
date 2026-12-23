import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/site/PageHero";
import { Invite, Reviews } from "@/components/site/sections";
import { getContent } from "@/lib/site-content";
import { WORK } from "@/lib/work";

export const metadata: Metadata = {
  title: "Portfolio",
  description: "Shops, communities, video calls, property and business tools, all online now. Open them and try them.",
};

export default async function WorkPage() {
  const reviews = await getContent("review");
  return (
    <>
      <PageHero colour="ink" title="Don’t take our word for it. Open them." lede={`${WORK.length} products, all online now.`} />
      <ul className="work-grid">
        {WORK.map((w) => (
          <li key={w.id}>
            <a href={w.url} target="_blank" rel="noreferrer">
              <Image src={w.image} alt="" width={1120} height={700} sizes="(max-width: 899px) 92vw, 48vw" />
              <h2>{w.name}</h2>
            </a>
            <p>{w.what}</p>
            <ul className="dots">
              {w.does.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <Reviews reviews={reviews} />
      <Invite title="Yours could be next." action="Start a project" />
    </>
  );
}
