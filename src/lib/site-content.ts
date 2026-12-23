import "server-only";
import { type Content, type Kind, type Message, slugify } from "./content-kinds";
import { db, hasDatabase } from "./db";
import { hasPage, STARTER_CONTENT } from "./site-defaults";

const starters = STARTER_CONTENT.map((c) => (hasPage(c.kind) ? { ...c, slug: slugify(c.title) } : c));

/** Published items of the given kinds. Dated items come newest first, the rest in the owner's order. */
export async function getContent(...kinds: Kind[]): Promise<Content[]> {
  if (!hasDatabase()) return starters.filter((c) => c.published && kinds.includes(c.kind));
  const sql = await db();
  return sql<Content[]>`SELECT * FROM content WHERE published AND kind IN ${sql(kinds)}
    ORDER BY published_on DESC NULLS LAST, sort, id`;
}

export async function getPost(slug: string): Promise<Content | undefined> {
  if (!hasDatabase()) return starters.find((c) => c.slug === slug);
  const sql = await db();
  const [row] = await sql<Content[]>`SELECT * FROM content WHERE slug = ${slug} AND published AND kind IN ('guide', 'news')`;
  return row;
}

export async function getAllContent(kind: Kind): Promise<Content[]> {
  const sql = await db();
  return sql<Content[]>`SELECT * FROM content WHERE kind = ${kind} ORDER BY published_on DESC NULLS LAST, sort, id`;
}

export async function getMessages(): Promise<Message[]> {
  const sql = await db();
  return sql<Message[]>`SELECT * FROM messages ORDER BY handled, created_at DESC LIMIT 500`;
}

export async function getSubscribers(): Promise<{ email: string; created_at: Date }[]> {
  const sql = await db();
  return sql<{ email: string; created_at: Date }[]>`SELECT * FROM subscribers ORDER BY created_at DESC`;
}
