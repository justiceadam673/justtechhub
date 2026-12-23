import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/site/JsonLd";
import { PageHero } from "@/components/site/PageHero";
import { PostBody } from "@/components/site/PostBody";
import { Invite } from "@/components/site/sections";
import { trailData } from "@/lib/structured-data";
import { lines } from "@/lib/work";
import { getWork } from "@/lib/work-data";

export async function generateMetadata({ params }: PageProps<"/work/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const work = (await getWork()).find((w) => w.slug === slug);
  if (!work) return {};
  const description = [work.what, ...lines(work.does)].join(". ");
  return { title: work.what ? `${work.name}: ${work.what}` : work.name, description, openGraph: { title: work.name, description, images: work.pictures.slice(0, 1).map((p) => p.src) } };
}

export default async function WorkItemPage({ params }: PageProps<"/work/[slug]">) {
  const { slug } = await params;
  const works = await getWork();
  const at = works.findIndex((w) => w.slug === slug);
  if (at < 0) notFound();
  const work = works[at];
  const next = works[(at + 1) % works.length];
  const does = lines(work.does);
  const [main, ...others] = work.pictures;
  return (
    <>
      <JsonLd data={trailData(["Portfolio", "/work"], [work.name, `/work/${work.slug}`])} />
      <PageHero colour="ink" title={work.name} lede={work.what}>
        {work.url && (
          <p className="work-open">
            <a className="button" href={work.url} target="_blank" rel="noreferrer">
              Try it live
            </a>
          </p>
        )}
      </PageHero>
      <div className="work-item">
        {main && (
          <Image className="work-main" src={main.src} alt={`${work.name} on screen`} width={main.width} height={main.height} sizes="(max-width: 1200px) 92vw, 1120px" preload />
        )}
        {(work.story || does.length > 0) && (
          <div className="work-about">
            {work.story && (
              <div className="work-story">
                <PostBody text={work.story} />
              </div>
            )}
            {does.length > 0 && (
              <div>
                <h2>What it does</h2>
                <ul className="dots">
                  {does.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
        {others.length > 0 && (
          <div className="work-more">
            {others.map((p, i) => (
              <Image key={p.id} src={p.src} alt={`${work.name}, picture ${i + 2}`} width={p.width} height={p.height} sizes="(max-width: 899px) 92vw, 46vw" />
            ))}
          </div>
        )}
        <p className="work-next">
          <Link className="more" href="/work">
            The whole portfolio
          </Link>
          {next.id !== work.id && (
            <Link className="more" href={`/work/${next.slug}`}>
              Next: {next.name}
            </Link>
          )}
        </p>
      </div>
      <Invite title="Yours could be next." action="Start a project" />
    </>
  );
}
