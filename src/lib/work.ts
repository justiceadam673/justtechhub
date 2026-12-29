export const FOUNDER = { name: "Adam Justice", github: "https://github.com/justiceadam673" };

export interface Picture {
  id: string;
  src: string;
  width: number;
  height: number;
}

/** A project in the portfolio. The first picture is the main one. */
export interface Work {
  id: number;
  /** Its address under /work. It stays the same when the name changes. */
  slug: string;
  name: string;
  what: string;
  /** Empty when there is nothing to open. */
  url: string;
  /** What it does, one thing on each line. */
  does: string;
  story: string;
  /** Also in the row under the founder, on the home and About pages. */
  home: boolean;
  published: boolean;
  /** The client project it came from. */
  project_id: number | null;
  pictures: Picture[];
}

/** The first projects. They are added to the database once, and stand in for it when there is none. Pictures are in public/work, 1920 by 1200. */
const STARTERS = [
  {
    id: "elhai",
    name: "Elhai Enterprise",
    what: "Solar shop with a system calculator",
    url: "https://www.elhaienterprise.com",
    image: "/work/elhai-enterprise-dec-2026.webp",
    does: ["Works out the solar system a home needs", "Sells products and takes quote requests", "Lets customers track an order"],
  },
  {
    id: "justgadget",
    name: "JUSTGadget",
    what: "Phone and gadget shop",
    url: "https://justgadgetsint.vercel.app",
    image: "/work/justgadget-dec-2026.webp",
    does: ["Basket, checkout and online payment", "Customer accounts with orders and a wishlist", "Stock, orders and sales figures for the owner"],
  },
  {
    id: "ybfi",
    name: "Young Builders Foundation",
    what: "Community and giving site",
    url: "https://ybfi.vercel.app",
    image: "/work/ybfi-dec-2026.webp",
    does: ["Member accounts and programme registration", "A library of books and recorded messages", "Emails members from inside the site"],
  },
  {
    id: "koinos",
    name: "Koinos",
    what: "Group video calls with the Bible, songs and prayer",
    url: "https://koinos-rho.vercel.app",
    image: "/work/koinos-dec-2026.webp",
    does: ["Video and screen sharing with nothing to install", "Guests join from a link with just a name", "Opens the Bible and song words beside the call", "Records calls and writes out what was said"],
  },
  {
    id: "ledgervest",
    name: "LedgerVest",
    what: "Record keeping for small businesses",
    url: "https://ledgervest.vercel.app",
    image: "/work/ledgervest-dec-2026.webp",
    does: ["Keeps a small business’s records in one place", "Turns the records into a view of its growth", "Lets the owner show that performance to investors"],
  },
  {
    id: "hometrace",
    name: "HomeTrace",
    what: "Property search with checked agents",
    url: "https://hometrace-nu.vercel.app",
    image: "/work/hometrace-dec-2026.webp",
    does: ["Homes and land to explore", "Homes are checked before they get a Verified badge", "A dashboard where agents manage their listings"],
  },
  {
    id: "eventhub",
    name: "EventHub",
    what: "Marketplace for event vendors",
    url: "https://eventhub-virid.vercel.app",
    image: "/work/eventhub-dec-2026.webp",
    does: ["Clients find and book vendors", "Messages between client and vendor", "Vendors see their bookings and earnings"],
  },
  {
    id: "letters",
    name: "Kindred Letters",
    what: "One Word letter, addressed to every family",
    url: "https://kindred-letters.vercel.app",
    image: "/work/kindred-letters-dec-2026.webp",
    does: ["Fills one letter for every name on a list", "Takes the list straight from Excel", "Keeps names and letters on your own device"],
  },
] as const;

export type WorkId = (typeof STARTERS)[number]["id"];

export const STARTER_WORK: Work[] = STARTERS.map(({ id, image, does, ...w }, i) => ({
  ...w,
  id: i + 1,
  slug: id,
  does: does.join("\n"),
  story: "",
  home: true,
  published: true,
  project_id: null,
  pictures: [{ id, src: image, width: 1920, height: 1200 }],
}));

/** The redesigns of December 2026: new pictures, and words that no longer matched the sites. Added to the database once. */
export const WORK_REFRESH: { pictures: [from: string, to: string][]; words: [slug: string, column: "name" | "what" | "does", from: string, to: string][] } = {
  pictures: [
    ["/work/elhai-enterprise.webp", "/work/elhai-enterprise-dec-2026.webp"],
    ["/work/justgadget.webp", "/work/justgadget-dec-2026.webp"],
    ["/work/ybfi.webp", "/work/ybfi-dec-2026.webp"],
    ["/work/koinos.webp", "/work/koinos-dec-2026.webp"],
    ["/work/ledgervest.webp", "/work/ledgervest-dec-2026.webp"],
    ["/work/hometrace.webp", "/work/hometrace-dec-2026.webp"],
    ["/work/eventhub.webp", "/work/eventhub-dec-2026.webp"],
    ["/work/letter-generator.webp", "/work/kindred-letters-dec-2026.webp"],
  ],
  words: [
    ["letters", "name", "Letter Generator", "Kindred Letters"],
    ["letters", "what", "One Word template, hundreds of letters", "One Word letter, addressed to every family"],
    ["koinos", "what", "Group video calls in the browser", "Group video calls with the Bible, songs and prayer"],
    [
      "koinos",
      "does",
      "Guests join from a link with just a name",
      "Guests join from a link with just a name\nOpens the Bible and song words beside the call",
    ],
    ["hometrace", "does", "Agents verify themselves before listing", "Homes are checked before they get a Verified badge"],
  ],
};

export const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/** Pictures are made smaller in the browser before they are sent, so anything above this is not from our form. */
export const MAX_PICTURE_BYTES = 900_000;
export const MAX_PICTURES = 12;

/** What a file really is, whatever its name says. Only kinds a browser can never run as code. */
export function pictureType(b: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && ascii(1, 8) === "PNG\r\n\x1a\n") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}
