import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/site/PageHero";
import { PostBody } from "@/components/site/PostBody";
import { Invite } from "@/components/site/sections";
import { formatDate } from "@/lib/dates";
import { getPost } from "@/lib/site-content";

export async function generateMetadata({ params }: PageProps<"/insights/[slug]">): Promise<Metadata> {
  const post = await getPost((await params).slug);
  return post ? { title: post.title, description: post.detail } : {};
}

export default async function PostPage({ params }: PageProps<"/insights/[slug]">) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  return (
    <>
      <PageHero colour="sky" title={post.title} lede={post.detail}>
        {post.published_on && (
          <p className="hero-date">
            <time dateTime={post.published_on}>{formatDate(post.published_on)}</time>
          </p>
        )}
      </PageHero>
      <article className="prose">
        <PostBody text={post.body} />
      </article>
      <Invite title="Have a problem to describe?" action="Describe it to us" />
    </>
  );
}
