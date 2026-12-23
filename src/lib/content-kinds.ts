/** Everything the owner can write for the website, and where it appears. Sections with nothing published stay hidden. */
export const KINDS = {
  review: {
    name: "Client reviews",
    one: "review",
    where: "Shown on the home page and the portfolio page.",
    title: "Client’s name",
    detail: "Their role and business",
    body: "What they said",
    link: "Their website",
    note: "Only add words the client wrote or agreed to share.",
  },
  faq: {
    name: "Questions and answers",
    one: "question",
    where: "Shown on the FAQ page. The first four also appear on the home page.",
    title: "Question",
    body: "Answer",
    note: "A question needs an answer before it can be shown.",
  },
  guide: {
    name: "Guides",
    one: "guide",
    where: "Shown on the Guides and news page. The newest three also appear on the home page.",
    title: "Title",
    detail: "One-line summary",
    body: "Text",
    note: "Leave an empty line between paragraphs. Start a line with ## for a heading, or with - for a list. Write a link as [words](/pricing).",
  },
  news: {
    name: "Company news",
    one: "news item",
    where: "Shown on the Guides and news page.",
    title: "Title",
    detail: "One-line summary",
    body: "Text",
    note: "Leave an empty line between paragraphs. Start a line with ## for a heading, or with - for a list. Write a link as [words](/pricing).",
  },
  team: {
    name: "Team",
    one: "team member",
    where: "Shown on the About page.",
    title: "Name",
    detail: "Role",
    body: "What they do, in a sentence or two",
    link: "A profile, such as LinkedIn",
    note: "",
  },
  client: {
    name: "Client names",
    one: "client",
    where: "Shown as a moving line of names under the opening of the home page.",
    title: "Business name",
    link: "Their website",
    note: "Only add clients who are happy to be named.",
  },
  figure: {
    name: "Figures",
    one: "figure",
    where: "Shown on the About page.",
    title: "The number, such as 40+",
    detail: "What it counts, such as projects delivered",
    note: "Use numbers you can prove if a client asks.",
  },
  partner: {
    name: "Partners",
    one: "partner",
    where: "Shown on the About page.",
    title: "Partner’s name",
    detail: "What you do together",
    link: "Their website",
    note: "",
  },
} as const;

export type Kind = keyof typeof KINDS;
export const KIND_IDS = Object.keys(KINDS) as [Kind, ...Kind[]];

export interface Content {
  id: number;
  kind: Kind;
  title: string;
  detail: string;
  body: string;
  link: string;
  slug: string | null;
  published: boolean;
  published_on: string | null;
  sort: number;
}

export const TOPICS = {
  project: "Help with a project we built",
  careers: "Working with Justtechhub",
  partnership: "A partnership",
  press: "Press",
  other: "Something else",
} as const;

export type Topic = keyof typeof TOPICS;
export const TOPIC_IDS = Object.keys(TOPICS) as [Topic, ...Topic[]];

export interface Message {
  id: number;
  topic: Topic;
  name: string;
  email: string;
  phone: string;
  body: string;
  handled: boolean;
  created_at: Date;
}

export const slugify = (title: string) =>
  title
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .replace(/-$/, "") || "post";
