import { PageHero } from "./PageHero";
import { PostBody } from "./PostBody";

export function LegalPage({ title, lede, updated, text }: { title: string; lede: string; updated: string; text: string }) {
  return (
    <>
      <PageHero colour="sky" title={title} lede={lede}>
        <p className="hero-date">Last changed {updated}</p>
      </PageHero>
      <article className="prose">
        <PostBody text={text} />
      </article>
    </>
  );
}
