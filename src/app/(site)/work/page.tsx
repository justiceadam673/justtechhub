import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/site/PageHero";
import { Invite, Reviews } from "@/components/site/sections";
import { WorkPicture } from "@/components/site/WorkPicture";
import { getContent } from "@/lib/site-content";
import { lines } from "@/lib/work";
import { getWork } from "@/lib/work-data";

export const metadata: Metadata = {
  title: "Portfolio of websites, online stores and apps",
  description: "Online stores, community sites, video calls, property and business software built by Justtechhub in Nigeria. Open them and try them.",
};

export default async function WorkPage() {
  const [reviews, works] = await Promise.all([getContent("review"), getWork()]);
  const online = works.filter((w) => w.url).length;
  const built = `${works.length} ${works.length === 1 ? "project" : "projects"}`;
  return (
    <>
      <PageHero
        colour="ink"
        title="Don’t take our word for it. Open them."
        lede={!works.length ? undefined : online === works.length ? `${built}, all online now.` : online ? `${built}, ${online} online now.` : `${built}.`}
      />
      <ul className="work-grid">
        {works.map((w) => (
          <li key={w.id}>
            <Link href={`/work/${w.slug}`}>
              <WorkPicture work={w} sizes="(max-width: 899px) 92vw, 48vw" />
              <h2>{w.name}</h2>
            </Link>
            {w.what && <p>{w.what}</p>}
            <ul className="dots">
              {lines(w.does).map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
            {w.url && (
              <a className="more" href={w.url} target="_blank" rel="noreferrer">
                Try it live
              </a>
            )}
          </li>
        ))}
      </ul>
      <Reviews reviews={reviews} />
      <Invite title="Yours could be next." action="Start a project" />
    </>
  );
}
