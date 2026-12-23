import type { Metadata } from "next";
import { PageHero } from "@/components/site/PageHero";
import { PostList } from "@/components/site/sections";
import { getContent } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Guides and news",
  description: "Plain advice on planning, choosing and paying for software, and news from Justtechhub.",
};

export default async function InsightsPage() {
  const posts = await getContent("guide", "news");
  return (
    <>
      <PageHero colour="orange" picture="page" title="Read this before you pay a developer." lede="Even if the developer is us." />
      <section className="reading">{posts.length ? <PostList posts={posts} /> : <p className="lede">The first guide is on its way.</p>}</section>
    </>
  );
}
