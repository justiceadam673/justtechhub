import { type Answers, INCOME, type IncomeId } from "./project-form.ts";

/** The nine parts of a Business Model Canvas, in the order they are filled in. */
export const CANVAS_PARTS = {
  segments: "Customer Segments",
  value: "Value Propositions",
  channels: "Channels",
  relationships: "Customer Relationships",
  revenue: "Revenue Streams",
  resources: "Key Resources",
  activities: "Key Activities",
  partners: "Key Partners",
  costs: "Cost Structure",
} as const;
export type CanvasPart = keyof typeof CANVAS_PARTS;

/** `guess` marks what we worked out, as opposed to what the client told us. */
export interface CanvasNote {
  text: string;
  guess: boolean;
}
export type Canvas = Record<CanvasPart, CanvasNote[]>;

const WORK: Record<IncomeId, string> = {
  products: "Buying, selling and restocking",
  services: "Doing the work for clients",
  bookings: "Keeping appointments",
  members: "Looking after members",
  courses: "Preparing and teaching courses",
  commission: "Bringing buyers and sellers together",
  adverts: "Growing an audience",
  gifts: "Showing supporters what their money does",
};

const ASSETS: Record<IncomeId, string> = {
  products: "Stock",
  services: "Skilled people",
  bookings: "A calendar with open times",
  members: "Things only members get",
  courses: "Course material",
  commission: "A network of sellers",
  adverts: "An audience",
  gifts: "The trust of supporters",
};

/** Fills in the whole canvas from the short form. The same answers always give the same canvas. */
export function buildCanvas(a: Answers): Canvas {
  const has = (...ids: string[]) => ids.some((id) => a.features.includes(id));
  const told = (...texts: (string | false)[]): CanvasNote[] => texts.filter((t): t is string => Boolean(t)).map((text) => ({ text, guess: false }));
  const guessed = (...texts: (string | false)[]): CanvasNote[] => texts.filter((t): t is string => Boolean(t)).map((text) => ({ text, guess: true }));
  const known = (list: string[]) => list.filter((t) => t !== "Not yet, we’re new" && t !== "Nobody yet");

  return {
    segments: told(...a.buyers, a.buyers_other),
    value: told(a.offer, ...a.reasons),
    channels: [...told(...known(a.channels)), ...guessed("The new website", has("newsletter") && "Newsletter", has("ads") && "Online adverts")],
    relationships: guessed(
      has("whatsapp") && "Personal help on WhatsApp",
      has("ai", "ailead") && "Instant answers, day and night",
      has("account") && "Customers serve themselves in their account",
      has("member") && "A community of members",
      has("newsletter") && "Regular news by email",
      !has("whatsapp", "ai", "ailead", "account", "member", "newsletter") && "Personal replies to each enquiry",
    ),
    revenue: [
      ...told(...a.income.map((i) => INCOME[i])),
      ...guessed(has("member") && !a.income.includes("members") && "Paid memberships", has("learn") && !a.income.includes("courses") && "Paid courses"),
    ],
    resources: guessed(
      "The website",
      ...a.income.map((i) => ASSETS[i]),
      a.costs.includes("Staff") && "The team",
      Boolean(a.needs.logo || a.needs.brand) && "The brand",
      has("account", "crm", "newsletter") && "The customer list",
    ),
    activities: guessed(
      ...a.income.map((i) => WORK[i]),
      has("delivery") && "Packing and delivering orders",
      has("google", "ads", "newsletter", "news") && "Marketing",
      "Answering customers",
    ),
    partners: [
      ...told(...known(a.helpers)),
      ...guessed(
        has("pay") && !a.helpers.includes("Banks and payment companies") && "Payment companies",
        has("delivery") && !a.helpers.includes("Delivery companies") && "Delivery companies",
        "Justtechhub, for the website",
      ),
    ],
    costs: [
      ...told(...a.costs),
      ...guessed("Building the website", "Web address and hosting", has("ai", "ailead") && "AI usage fees", Boolean(a.care) && "Monthly website care", has("ads") && "Money for adverts"),
    ],
  };
}
