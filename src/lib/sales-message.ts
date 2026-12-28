import type { KindId } from "./map-data";
import { whatsappNumber } from "./outreach.ts";
import { addDays, formatDate } from "./dates.ts";
import { FAULTS, isFault } from "./site-check.ts";
import type { Work } from "./work";

/** The sales message to a business that has not written to us. Kept free of server code, because the browser fills it in. */

export const CHANNELS = { whatsapp: "WhatsApp", email: "Email" } as const;
export type Channel = keyof typeof CHANNELS;

/** After this many in a day the workspace advises to stop. A careful choice of ours, not a published limit. */
export const DAILY_ADVICE = 20;

/** Emails the workspace itself sends in a day, from everyone together, because they all use one Gmail account. */
export const DAILY_EMAILS = 20;

/** Every message ends with this, whatever the template says. */
export const STOP_LINE = "If you’d rather not hear from us, reply STOP and I won’t write again.";

export interface Templates {
  whatsapp: string;
  subject: string;
  email: string;
}

export const DEFAULT_TEMPLATES: Templates = {
  whatsapp: `Hello {business}, this is {sender}. {seen}

{reason}

We design and build websites, online stores, booking systems and business software.

{example}

{offer}

May I show you what we could build for you?`,
  subject: "An idea for {business}",
  email: `Hello {business},

This is {sender}. {seen}

{reason}

What we do:
- Websites and online stores
- Booking systems and web apps
- Software for sales, stock and records
- Automation and AI for work you repeat every week

{products}

{offer}

May I show you what we could build for you? Just reply to this email, or see more of our work at {website}

{sender}`,
};

/** The answer to someone who posted work. They asked for replies, so there is no discount and no pitch. */
const GIG_TEMPLATES: Templates = {
  whatsapp: `Hello, this is {sender}. I saw your post: “{gig}”

We’re a software company and we’d like to do this work for you.

{example}

Could you tell me a little more about what you need, and by when? I’ll come back with a plan and a price.`,
  subject: "About your post: {gig}",
  email: `Hello,

This is {sender}. I saw your post: “{gig}”

We’re a software company and we’d like to do this work for you.

{products}

Could you tell me a little more about what you need, and by when? I’ll come back with a plan and a price.

{sender}
{website}`,
};

const TENDER_TEMPLATES: Templates = {
  whatsapp: `Hello, this is {sender}, a software company. I’m writing about “{gig}”.

We’d like to take part. Could you please tell me how to get the full documents, how to submit our offer, and whether a company like ours may apply?

Thank you.`,
  subject: "Question about: {gig}",
  email: `Hello,

This is {sender}, a software company. I’m writing about “{gig}”.

We’d like to take part. Could you please tell me:
- how to get the full documents
- how to submit our offer
- whether a company like ours may apply

{products}

Thank you.

{sender}
{website}`,
};

/** To a business whose website could be better. */
const SITE_TEMPLATES: Templates = {
  whatsapp: `Hello {business}, this is {sender}. I found you on a public business map and looked at your website. I noticed:

{faults}

We can put this right, or build you a new website.

{example}

{offer}

Shall I send you a short plan and a price?`,
  subject: "Something I noticed on the {business} website",
  email: `Hello {business},

This is {sender}. I found you on a public business map and looked at your website. I noticed:

{faults}

We can put this right, or build you a new website.

{products}

{offer}

Shall I send you a short plan and a price? Just reply to this email, or see more of our work at {website}

{sender}`,
};

/** What each word in braces becomes, for the page where the templates are edited. */
export const BLANKS = {
  business: "the business’s name",
  sender: "your name and the company",
  seen: "where you found them, and that no website is listed if so",
  reason: "why their kind of business needs this",
  example: "one project from your portfolio that suits them",
  products: "three projects from your portfolio",
  offer: "your early discount and the last day to reply, while it lasts",
  website: "your website’s address",
} as const;

const GENERAL = "When people hear about a business, many look it up online first. A website lets them find you, see what you offer and contact you at any hour.";

/** Why a business of each kind needs us, and which portfolio projects suit it, best first. */
const PITCHES: Record<KindId, { reason: string; work: string[] }> = {
  shops: { reason: "With an online store, customers could see what you sell, order and pay, even after you close.", work: ["justgadget", "elhai"] },
  food: { reason: "With your menu online, customers could order or book a table directly with you, without waiting for a reply.", work: ["justgadget", "eventhub"] },
  hotels: { reason: "With your own booking page, guests could see your rooms and book directly with you at any hour.", work: ["hometrace", "eventhub"] },
  schools: { reason: "With the right school website, parents could find your fees, dates and admission forms without calling the office.", work: ["ybfi", "letters"] },
  health: { reason: "With the right website, patients could check your services and opening hours, and book a visit without calling.", work: ["ledgervest", "letters"] },
  beauty: { reason: "With a booking page, clients could see your styles and prices and choose a time themselves, while you keep working.", work: ["eventhub", "justgadget"] },
  offices: { reason: "New clients often check a company online before they call. A good website shows them what you do and lets them ask for a quote.", work: ["hometrace", "letters"] },
  leisure: { reason: "With a booking page, people could see what’s on, reserve a place and pay online.", work: ["eventhub", "ybfi"] },
  building: { reason: "With the right website, you could show the jobs you’ve finished and receive quote requests at any hour.", work: ["elhai", "hometrace"] },
  cars: { reason: "With the right website, buyers could see what you have in stock and book a viewing or a repair online.", work: ["justgadget", "elhai"] },
  worship: { reason: "With the right website, members and visitors could find your service times, listen to messages and give online.", work: ["ybfi", "koinos"] },
};

export interface Offer {
  /** 0 when there is no discount. */
  percent: number;
  /** How long a business has to reply, counted from the day it was first written to. */
  days: number;
}

/** The last day a business can take the discount. Writing again never starts the count afresh. */
export const offerEnds = (offer: Offer, today: string, firstWritten: string | null) => addDays(firstWritten ?? today, offer.days);

/** Empty when there is no discount, or when this business's time for it is over. */
export function offerLine(offer: Offer, today: string, firstWritten: string | null = null): string {
  const ends = offerEnds(offer, today, firstWritten);
  if (!offer.percent || ends < today) return "";
  return `We’re giving our early clients ${offer.percent}% off their first project. It’s yours if you reply by ${formatDate(ends)}.`;
}

/** All a message needs besides the business itself. */
export interface Kit {
  templates: Templates;
  offer: Offer;
  today: string;
  sender: string;
  /** The Gmail address the workspace can send from, or null when emails have to be opened in Gmail. */
  mailbox: string | null;
  siteUrl: string;
  work: Pick<Work, "slug" | "name" | "what">[];
}

/** Someone without a name yet has their email address in its place. */
export const senderName = (name: string, company: string) => (name.includes("@") ? company : `${name} from ${company}`);

export interface Recipient {
  business: string;
  kind: string | null;
  hasWebsite: boolean;
  /** The day of the first message to them, if there was one. */
  firstWritten: string | null;
  /** The work they posted, if that is how they were found. */
  gig?: { title: string; kind: string } | null;
  /** What could be better on their website. */
  faults?: string[] | null;
}

const faultsOf = (to: Recipient) => (to.faults ?? []).filter(isFault);

/** The wording that suits how they were found. Leadership edits the first of these, for Find clients. */
export function templatesFor(to: Recipient, kit: Kit): Templates {
  if (to.gig) return to.gig.kind === "tender" ? TENDER_TEMPLATES : GIG_TEMPLATES;
  return faultsOf(to).length ? SITE_TEMPLATES : kit.templates;
}

/** The whole message in one channel, as it is offered to be sent. */
export function draftMessage(channel: Channel, to: Recipient, kit: Kit): string {
  const text = writeMessage(templatesFor(to, kit)[channel], to, kit);
  // An answer to someone's own post isn't marketing, so it needs no way out.
  return to.gig ? text : withStopLine(text);
}

export function writeMessage(template: string, to: Recipient, kit: Kit): string {
  const pitch = to.kind && Object.hasOwn(PITCHES, to.kind) ? PITCHES[to.kind as KindId] : null;
  const fitting = (pitch?.work ?? []).flatMap((slug) => kit.work.find((w) => w.slug === slug) ?? []);
  const work = [...new Set([...fitting, ...kit.work])].slice(0, 3);
  const address = (w: Kit["work"][number]) => `${kit.siteUrl}/work/${w.slug}`;
  const values: Record<keyof typeof BLANKS | "gig" | "faults", string> = {
    business: to.business,
    sender: kit.sender,
    seen: to.hasWebsite ? "I found you on a public business map." : "I found you on a public business map, and saw no website listed for you.",
    reason: pitch?.reason ?? GENERAL,
    example: work[0] ? `Something we built: ${work[0].name} (${work[0].what}). ${address(work[0])}` : "",
    products: work.length ? `Some of what we’ve built:\n${work.map((w) => `- ${w.name}: ${w.what}. ${address(w)}`).join("\n")}` : "",
    offer: offerLine(kit.offer, kit.today, to.firstWritten),
    website: kit.siteUrl,
    gig: to.gig?.title ?? "",
    faults: faultsOf(to).map((f) => `- ${FAULTS[f].says}`).join("\n"),
  };
  return template
    .replace(/\r\n/g, "\n")
    .replace(/\{(\w+)\}/g, (whole, name: string) => (Object.hasOwn(values, name) ? values[name as keyof typeof values] : whole))
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const withStopLine = (message: string) => `${message.trim()}\n\n${STOP_LINE}`;

/** For an email that goes out at once: the way to stop is put back if it was taken out. */
export const keepStopLine = (message: string) => (/\bSTOP\b/.test(message) ? message.trim() : withStopLine(message));

/** A word in braces that isn't one of ours would reach a client as it is. */
export const unknownBlank = (template: string) => [...template.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]).find((name) => !Object.hasOwn(BLANKS, name));

export const whatsappLink = (number: string, message: string) => `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
export const gmailLink = (to: string, subject: string, body: string) =>
  `https://mail.google.com/mail/?${new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body })}`;
export const mailLink = (to: string, subject: string, body: string) =>
  `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, "\r\n"))}`;

/** How a "please stop" is remembered: by map entry, number and address, so the same business found twice stays left alone. */
export const contactKeys = (c: { map_ref: string | null; phone: string; email: string }) =>
  [c.map_ref, whatsappNumber(c.phone) ?? c.phone.replace(/\D/g, ""), c.email.trim().toLowerCase()].filter((k): k is string => Boolean(k));
