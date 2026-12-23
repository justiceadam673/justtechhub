import type { PlanId } from "./plans";

/** A thing the finished website can do, in the client's words, with the price list items it needs. */
export interface Feature {
  id: string;
  label: string;
  codes: string[];
  /** Asks how many, and prices the first code by it. */
  count?: { label: string; max: number };
  /** Only one feature with the same `pick` can be chosen. */
  pick?: string;
}

export const VISITOR_FEATURES: Feature[] = [
  { id: "whatsapp", label: "Chat with you on WhatsApp", codes: ["F8"] },
  { id: "pay", label: "Pay online", codes: ["I1"], count: { label: "Payment companies, such as Paystack", max: 4 } },
  { id: "transfer", label: "Pay by bank transfer", codes: ["I2"] },
  { id: "book", label: "Book a time", codes: ["F3", "F17"] },
  { id: "account", label: "Have their own account", codes: ["F1"] },
  { id: "search", label: "Search and filter", codes: ["F5"] },
  { id: "news", label: "Read your blog", codes: ["F4"] },
  { id: "ai", label: "Get answers from an AI assistant", codes: ["A1"], pick: "ai" },
  { id: "ailead", label: "Leave their details with an AI assistant", codes: ["A2"], pick: "ai" },
  { id: "language", label: "Read it in another language", codes: ["F11"], count: { label: "Extra languages", max: 5 } },
  { id: "currency", label: "See prices in other currencies", codes: ["F12"] },
  { id: "member", label: "Pay to be members", codes: ["F13"] },
  { id: "learn", label: "Take courses", codes: ["F14"] },
  { id: "files", label: "Send and download files", codes: ["F15"] },
  { id: "map", label: "Find your branches on a map", codes: ["F16"] },
];

export const STORE_FEATURES: Feature[] = [
  { id: "delivery", label: "Delivery prices by area", codes: ["F21"] },
  { id: "coupons", label: "Discount codes", codes: ["F20"] },
  { id: "stock", label: "Stock levels", codes: ["F19"] },
  { id: "products", label: "More than 50 products", codes: ["F22"], count: { label: "Extra sets of 50", max: 20 } },
];

export const TEAM_FEATURES: Feature[] = [
  { id: "google", label: "Get found on Google", codes: ["S1", "S2", "I7"] },
  { id: "ads", label: "Run our first online ads", codes: ["S6", "S7"] },
  { id: "newsletter", label: "Send a newsletter", codes: ["S8"] },
  { id: "office", label: "Let staff manage everything in one place", codes: ["F9", "F10"] },
  { id: "reports", label: "Show us reports", codes: ["F18"] },
  { id: "crm", label: "Connect to our customer list (CRM)", codes: ["I4"] },
  { id: "books", label: "Connect to our accounting", codes: ["I5"] },
  { id: "legal", label: "Come with legal pages", codes: ["C5"] },
  { id: "safe", label: "Protect customers’ data", codes: ["L1", "L2", "L3"] },
  { id: "train", label: "Come with training for our team", codes: ["R1", "R2"] },
];

export const LOOK_FEATURES: Feature[] = [
  { id: "design", label: "A design made only for us", codes: ["D3"] },
  { id: "motion", label: "Movement and animation", codes: ["D6"] },
];

export const FEATURES = [...VISITOR_FEATURES, ...STORE_FEATURES, ...TEAM_FEATURES, ...LOOK_FEATURES];

/** Things a project needs. The client has each one, wants it made, or doesn't need it. */
export const NEEDS = [
  { id: "logo", name: "Logo", codes: ["D1"] },
  { id: "brand", name: "Brand colours and fonts", codes: ["D2"] },
  { id: "words", name: "Words for the pages", codes: ["C1"] },
  { id: "photos", name: "Photos", codes: ["C2"] },
  { id: "domain", name: "Web address and hosting", codes: ["T1"] },
  { id: "move", name: "An old website to move", codes: ["C4", "S4", "T6"] },
] as const;
export type NeedId = (typeof NEEDS)[number]["id"];

export const CARE = ["M1", "M2", "M3"] as const;

export const REASONS = ["Better quality", "Lower prices", "We’re faster", "People trust us", "We’re close by", "Nobody else offers it", "We’re easy to deal with"];
export const BUYERS = ["Everyday people", "Families", "Young people", "Women", "Men", "Small businesses", "Big companies", "Schools", "Churches and communities", "Government", "People abroad"];
export const CHANNELS = ["WhatsApp", "Instagram", "Facebook", "TikTok", "Google", "People tell people", "They walk in", "Events", "Adverts", "Not yet, we’re new"];
export const INCOME = {
  products: "Products",
  services: "Services",
  bookings: "Bookings",
  members: "Memberships",
  courses: "Courses",
  commission: "Commission",
  adverts: "Adverts",
  gifts: "Donations",
} as const;
export type IncomeId = keyof typeof INCOME;
export const INCOME_IDS = Object.keys(INCOME) as IncomeId[];
export const COSTS = ["Stock and materials", "Staff", "Rent", "Transport and delivery", "Power and fuel", "Marketing", "Software and internet"];
export const HELPERS = ["Suppliers", "Delivery companies", "Agents or resellers", "Banks and payment companies", "Freelancers", "Other businesses", "Nobody yet"];
export const FEELS = ["Modern", "Luxurious", "Playful", "Serious", "Simple", "Bold", "Warm"];

/** Where the browser keeps a half-finished form. */
export const DRAFT_KEY = "jth-project";

export interface Answers {
  /** Null when the client asked us to choose. */
  package: number | null;
  business: string;
  offer: string;
  reasons: string[];
  buyers: string[];
  buyers_other: string;
  channels: string[];
  income: IncomeId[];
  costs: string[];
  helpers: string[];
  features: string[];
  counts: Record<string, number>;
  needs: Partial<Record<NeedId, "have" | "make">>;
  word_pages: number;
  feels: string[];
  like: string;
  care: string;
  rush: boolean;
  wanted_by: string;
  plan: PlanId;
  discount: boolean;
  discount_price: string;
  discount_reason: string;
  goal: string;
  avoid: string;
}

export const EMPTY_ANSWERS: Answers = {
  package: null,
  business: "",
  offer: "",
  reasons: [],
  buyers: [],
  buyers_other: "",
  channels: [],
  income: [],
  costs: [],
  helpers: [],
  features: [],
  counts: {},
  needs: {},
  word_pages: 5,
  feels: [],
  like: "",
  care: "",
  rush: false,
  wanted_by: "",
  plan: "50_30_20",
  discount: false,
  discount_price: "",
  discount_reason: "",
  goal: "",
  avoid: "",
};
