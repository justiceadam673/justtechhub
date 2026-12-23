export const FOUNDER = { name: "Adam Justice", github: "https://github.com/justiceadam673" };

/** Finished products, in the order they are shown. Pictures are in public/work, 1120 by 700. */
export const WORK = [
  {
    id: "elhai",
    name: "Elhai Enterprise",
    what: "Solar shop with a system calculator",
    url: "https://www.elhaienterprise.com",
    image: "/work/elhai-enterprise.webp",
    does: ["Works out the solar system a home needs", "Sells products and takes quote requests", "Lets customers track an order"],
  },
  {
    id: "justgadget",
    name: "JUSTGadget",
    what: "Phone and gadget shop",
    url: "https://justgadgetsint.vercel.app",
    image: "/work/justgadget.webp",
    does: ["Basket, checkout and online payment", "Customer accounts with orders and a wishlist", "Stock, orders and sales figures for the owner"],
  },
  {
    id: "ybfi",
    name: "Young Builders Foundation",
    what: "Community and giving site",
    url: "https://ybfi.vercel.app",
    image: "/work/ybfi.webp",
    does: ["Member accounts and programme registration", "A library of books and recorded messages", "Emails members from inside the site"],
  },
  {
    id: "koinos",
    name: "Koinos",
    what: "Group video calls in the browser",
    url: "https://koinos-rho.vercel.app",
    image: "/work/koinos.webp",
    does: ["Video and screen sharing with nothing to install", "Guests join from a link with just a name", "Records calls and writes out what was said"],
  },
  {
    id: "ledgervest",
    name: "LedgerVest",
    what: "Record keeping for small businesses",
    url: "https://ledgervest.vercel.app",
    image: "/work/ledgervest.webp",
    does: ["Keeps a small business’s records in one place", "Turns the records into a view of its growth", "Lets the owner show that performance to investors"],
  },
  {
    id: "hometrace",
    name: "HomeTrace",
    what: "Property search with checked agents",
    url: "https://hometrace-nu.vercel.app",
    image: "/work/hometrace.webp",
    does: ["Homes and land to explore", "Agents verify themselves before listing", "A dashboard where agents manage their listings"],
  },
  {
    id: "eventhub",
    name: "EventHub",
    what: "Marketplace for event vendors",
    url: "https://eventhub-virid.vercel.app",
    image: "/work/eventhub.webp",
    does: ["Clients find and book vendors", "Messages between client and vendor", "Vendors see their bookings and earnings"],
  },
  {
    id: "letters",
    name: "Letter Generator",
    what: "One Word template, hundreds of letters",
    url: "https://kindred-letters.vercel.app",
    image: "/work/letter-generator.webp",
    does: ["Fills one letter for every name on a list", "Takes the list straight from Excel", "Keeps names and letters on your own device"],
  },
] as const;

export type WorkId = (typeof WORK)[number]["id"];
export const workById = (id: WorkId) => WORK.find((w) => w.id === id)!;
