import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { PAGES, SERVICES } from "@/lib/offer";
import { getContent } from "@/lib/site-content";
import { SITE_URL } from "@/lib/site-url";
import { getWork } from "@/lib/work-data";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [posts, works] = await Promise.all([getContent("guide", "news"), getWork()]);
  return [
    { url: `${SITE_URL}/` },
    ...PAGES.map((p) => ({ url: SITE_URL + p.href })),
    ...SERVICES.map((s) => ({ url: `${SITE_URL}/services/${s.id}` })),
    ...works.map((w) => ({ url: `${SITE_URL}/work/${w.slug}` })),
    ...posts.map((p) => ({ url: `${SITE_URL}/insights/${p.slug}`, lastModified: p.published_on ?? undefined })),
  ];
}
