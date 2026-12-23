import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { PAGES } from "@/lib/offer";
import { getContent } from "@/lib/site-content";
import { SITE_URL } from "@/lib/site-url";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const posts = await getContent("guide", "news");
  return [
    { url: `${SITE_URL}/` },
    ...PAGES.map((p) => ({ url: SITE_URL + p.href })),
    ...posts.map((p) => ({ url: `${SITE_URL}/insights/${p.slug}`, lastModified: p.published_on ?? undefined })),
  ];
}
