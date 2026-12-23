import type { Content, Kind } from "./content-kinds";
import { SEARCH_GUIDES } from "./search-guides.ts";

type Starter = Pick<Content, "kind" | "title"> & Partial<Content>;

const FIRST_DAY = "2026-12-23";

/** What the website starts with. The unanswered questions wait in the private office and never show until answered. */
const STARTERS: Starter[] = [
  {
    kind: "faq",
    title: "I don’t know what software I need. Can I still write to you?",
    body: "Yes. Describe what goes wrong in your business, in your own words. Working out what to build is our job.",
  },
  {
    kind: "faq",
    title: "How do I pay?",
    body: "In parts, and you choose how. Either 70% before work begins and 30% when it is done, or 50% before work begins, then 30% when you approve the design and 20% before launch. If you pay all at once, you get 5% off.",
  },
  { kind: "faq", title: "When does work start?", body: "When your first payment arrives. Before that we agree what will be built and what it costs." },
  {
    kind: "faq",
    title: "What will it cost?",
    body: "It depends on what has to be built. The pricing page has a price for every package and extra. The form on the Apply page adds them up as you choose.",
  },
  {
    kind: "faq",
    title: "Do I have to pick a package?",
    body: "No. Packages are a starting point. Choose “Not sure, pick for me” on the form and we suggest one.",
  },
  {
    kind: "faq",
    title: "Can I see things you have already built?",
    body: "Yes. The portfolio page has products that are online now. Open them and try them yourself.",
  },
  { kind: "faq", title: "Who owns the design and the code when it is finished?" },
  { kind: "faq", title: "How long does a project take?" },
  { kind: "faq", title: "Do you look after the software once it is live?" },
  { kind: "faq", title: "How many changes can I ask for?" },
  { kind: "faq", title: "What happens if I need to cancel?" },
  { kind: "faq", title: "Do you work with clients outside Nigeria?" },
  {
    kind: "guide",
    title: "How to describe a software problem so it gets solved",
    detail: "Five things to write down before you speak to any developer.",
    body: `Most software projects go wrong before anyone writes code. The client asks for an app, the developer builds an app, and the problem is still there.

The fix is to describe the problem first. You don’t need technical words for that. You need these five things.

## 1. What happens now
Write the steps as they really happen, including the untidy ones. “A customer sends a message, my sister writes it in a book, and I check the book at night.”

## 2. Where it breaks
Point at one step. “If she is away, nobody writes it down and we lose the order.”

## 3. What it costs you
Count something: orders lost in a week, hours spent each Friday, money you could not account for last month. A rough count is fine. It tells you how much a solution is worth.

## 4. Who is involved
List everyone who touches the work, and what they use. Staff with small phones and poor data need something different from staff at a desk.

## 5. What good looks like
Finish this sentence: “I will know it works when…” That sentence becomes the test for the finished product.

Send those five answers to whoever you want to hire. The good ones will ask you more questions about them.`,
  },
  {
    kind: "guide",
    title: "Website, app or business system: which one do you need?",
    detail: "Three words people mix up, and a simple way to choose.",
    body: `People often ask for an app when a website would do, or for a website when the trouble is behind the counter. Start from who will use it.

## A website is for people who don’t know you yet
It says what you do, shows your work and gives people a way to reach you. If your trouble is that nobody finds you, start here.

## An app is for people who come back
Customers sign in, order, book or check on something. If the same people contact you again and again for the same thing, an app saves you both the messages.

It does not have to come from an app store. A web app opens from a link and works on any phone.

## A business system is for you and your staff
Stock, sales, records and permissions. Customers may never see it. If your trouble is that you can’t tell what was sold or who owes you, this is the one.

## When you need more than one
Many businesses do, but rarely on the same day. Build the one that removes the most expensive problem first. The next one is easier to plan once you have seen how people use it.`,
  },
  {
    kind: "guide",
    title: "Why paying in parts protects both sides",
    detail: "What each payment is for, and what to check before you make it.",
    body: `Software is made for you before it exists, so both sides carry a risk. The client fears paying for nothing. The builder fears working for nothing. Paying in parts shares that risk.

## The first payment starts the work
It reserves the time and shows the project is real. Before you pay it, you should have in writing what will be built, the full price and when each later payment falls due.

## A middle payment marks progress
On a three-part plan, the second payment comes while there is still work to do. See something working before you make it. A screen you can click tells you more than a report.

## The last payment closes the project
Before you make it, go back to the list you agreed at the start and try each item yourself, on your own phone.

## Two parts or three?
Two parts are simpler. Three parts lower the first payment and give you one more point to check progress.

Whichever you choose, keep the agreement and every receipt in one place.`,
  },
  ...SEARCH_GUIDES.map((g) => ({ kind: "guide" as const, ...g })),
];

export const STARTER_CONTENT: Content[] = STARTERS.map((s, i) => ({
  id: -(i + 1),
  detail: "",
  body: "",
  link: "",
  slug: null,
  published: Boolean(s.body),
  published_on: s.kind === "guide" ? FIRST_DAY : null,
  sort: i + 1,
  ...s,
}));

export const hasPage = (kind: Kind) => kind === "guide" || kind === "news";

/** Answers from the pricing guide to questions the site first launched without. */
export const STARTER_ANSWERS: [question: string, answer: string][] = [
  [
    "Who owns the design and the code when it is finished?",
    "You do, once the last payment has arrived. Tools and licences made by others stay with the companies that made them. Your web address and hosting are in your name from the start.",
  ],
  [
    "How long does a project take?",
    "A landing page takes 1 to 2 weeks and a business website 3 to 5. A store takes 5 to 8, and a custom web app 10 or more. The time starts when your first payment and everything we need from you have arrived.",
  ],
  [
    "Do you look after the software once it is live?",
    "Yes. Faults are fixed free for 30 days after launch. After that you can choose a monthly care plan, or look after it yourself.",
  ],
  [
    "How many changes can I ask for?",
    "Two rounds of design changes are included. More rounds have a fixed price, and new ideas after you sign are priced before we do them.",
  ],
];
