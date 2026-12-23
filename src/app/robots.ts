import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

/** The search page is not listed here: it asks not to be indexed, and Google has to open it to see that. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/agreement", "/pay/"] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
