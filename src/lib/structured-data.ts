import type { Content } from "./content-kinds";
import { SITE_URL } from "./site-url";
import type { Settings } from "./types";
import { FOUNDER } from "./work";

const COMPANY = `${SITE_URL}/#company`;

/** A Nigerian number written the local way, as the rest of the world dials it. */
export function dialled(phone: string) {
  const digits = phone.replace(/[^\d+]/g, "");
  return /^0\d{10}$/.test(digits) ? `+234${digits.slice(1)}` : digits;
}

export function companyData(settings: Pick<Settings, "company_name" | "email" | "phone">) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": COMPANY,
        name: settings.company_name,
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/brand/icon.png`,
        description: "A software company in Nigeria that designs and builds websites, online stores, web apps and business software.",
        founder: { "@type": "Person", name: FOUNDER.name, sameAs: FOUNDER.github },
        areaServed: { "@type": "Country", name: "Nigeria" },
        ...(settings.email && { email: settings.email }),
        ...(settings.phone && { telephone: dialled(settings.phone) }),
      },
      { "@type": "WebSite", name: settings.company_name, url: `${SITE_URL}/`, publisher: { "@id": COMPANY } },
    ],
  };
}

export function serviceData(service: { id: string; name: string; description: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: service.description,
    url: `${SITE_URL}/services/${service.id}`,
    areaServed: { "@type": "Country", name: "Nigeria" },
    provider: { "@type": "Organization", "@id": COMPANY, name: "Justtechhub", url: `${SITE_URL}/` },
  };
}

export function articleData(post: Content) {
  const company = { "@type": "Organization", "@id": COMPANY, name: "Justtechhub", url: `${SITE_URL}/` };
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.detail,
    mainEntityOfPage: `${SITE_URL}/insights/${post.slug}`,
    image: `${SITE_URL}/opengraph-image`,
    author: company,
    publisher: company,
    ...(post.published_on && { datePublished: post.published_on }),
  };
}

/** Where the page sits in the site, for the line above its title in search results. */
export function trailData(...steps: [name: string, path: string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [["Home", "/"], ...steps].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: SITE_URL + path })),
  };
}
