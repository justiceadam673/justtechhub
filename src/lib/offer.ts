import type { WorkId } from "./work";

export const SERVICES: { id: string; name: string; line: string; gets: string[]; example: WorkId; price: string }[] = [
  {
    id: "websites",
    name: "Websites",
    line: "For when people can’t find you, or find you and can’t tell what you do.",
    gets: ["Pages written around what your customers ask", "An enquiry form that keeps every message", "Fast on a small phone with poor data"],
    example: "ybfi",
    /** Where its price starts, as a code from the price list. */
    price: "P1",
  },
  {
    id: "online-shops",
    name: "Online shops",
    line: "For when selling means answering the same questions in chat all day.",
    gets: ["Products, prices and stock you change yourself", "Checkout with online payment", "Orders in one list, from paid to delivered"],
    example: "justgadget",
    price: "P5",
  },
  {
    id: "web-apps",
    name: "Web apps",
    line: "For when your customers need to do something, not just read about it.",
    gets: ["Accounts, bookings, messages or calls", "Opens from a link, with no app store", "Different screens for customers and for you"],
    example: "eventhub",
    price: "P6",
  },
  {
    id: "business-systems",
    name: "Business systems",
    line: "For when nobody can say what was sold, what is left or who still owes.",
    gets: ["Sales, stock and records in one place", "Each person sees only their part", "Figures that are up to date when you open them"],
    example: "ledgervest",
    price: "P6",
  },
  {
    id: "automation",
    name: "Automation",
    line: "For when someone does the same task by hand, a hundred times.",
    gets: ["One small tool for one repeated job", "Works with the files you already use", "Hours of copying done in minutes"],
    example: "letters",
    price: "A6",
  },
];

export const PROBLEMS = {
  found: { label: "people can’t find us", service: "websites" },
  orders: { label: "orders get lost in chats", service: "online-shops" },
  money: { label: "I can’t see my own money", service: "business-systems" },
  hand: { label: "we do everything by hand", service: "automation" },
} as const;

export type ProblemId = keyof typeof PROBLEMS;
export const PROBLEM_IDS = Object.keys(PROBLEMS) as ProblemId[];

/** For each kind of business: how it reads in a sentence, and what we would build for each problem. */
export const INDUSTRIES: { id: string; name: string; says: string; build: Record<ProblemId, string>; example: WorkId }[] = [
  {
    id: "shops",
    name: "Shops and retail",
    says: "a shop",
    build: {
      found: "A shop front online, with every product on its own page, so people who search for it land on you.",
      orders: "A shop with a basket and checkout. Every order arrives in one list, already paid for.",
      money: "Stock and sales on one screen, so you know what sold today and what is about to run out.",
      hand: "A tool that updates stock with each sale and writes the receipt for you.",
    },
    example: "justgadget",
  },
  {
    id: "energy",
    name: "Solar and energy",
    says: "a solar company",
    build: {
      found: "A site with a calculator that tells visitors what system they need, then asks how to reach them.",
      orders: "Quote requests and orders in one place, each with its own tracking page for the customer.",
      money: "Every quote, deposit and balance side by side, so nothing is installed and then forgotten.",
      hand: "A calculator that turns a list of appliances into a quote you can send.",
    },
    example: "elhai",
  },
  {
    id: "property",
    name: "Property",
    says: "a property business",
    build: {
      found: "Listings people can search by area and price, each with its own page to share.",
      orders: "Every enquiry attached to the property it is about, with the agent who should answer it.",
      money: "Rent and commission by property, with what is late at the top.",
      hand: "One form that publishes a listing everywhere it needs to appear.",
    },
    example: "hometrace",
  },
  {
    id: "events",
    name: "Events",
    says: "an events business",
    build: {
      found: "A gallery of your past events, sorted by occasion, that ends in a booking form.",
      orders: "A calendar clients book from, so two people can’t take the same date.",
      money: "Deposits, balances and vendor costs for each event, so you know what it really earned.",
      hand: "Guest lists, invitations and reminders sent from one list of names.",
    },
    example: "eventhub",
  },
  {
    id: "communities",
    name: "Churches and communities",
    says: "a church or community",
    build: {
      found: "A home for your programmes and recordings that a newcomer can understand in a minute.",
      orders: "Registration for each programme, with names and numbers saved as people sign up.",
      money: "Giving recorded by purpose, with a clear report for the people who gave.",
      hand: "Letters and messages to every member, written once.",
    },
    example: "ybfi",
  },
  {
    id: "schools",
    name: "Schools",
    says: "a school",
    build: {
      found: "A site that answers what parents ask first: fees, classes, location and how to apply.",
      orders: "Admission forms online, each one marked received, checked or accepted.",
      money: "Fees by class and by child, with who has paid and who hasn’t.",
      hand: "One letter to parents, filled in with every child’s name in minutes.",
    },
    example: "letters",
  },
  {
    id: "services",
    name: "Service businesses",
    says: "a service business",
    build: {
      found: "A site that shows the work you have done and makes it easy to ask for the same.",
      orders: "Jobs with a customer, a date and a status, so nobody has to scroll back to find them.",
      money: "Invoices and payments for each client, and the total you are owed.",
      hand: "Quotes, invoices and reminders made from the details you have already entered.",
    },
    example: "ledgervest",
  },
];

export const STEPS = [
  ["Tell us what hurts", "Describe the problem in your own words. You don’t need to know what software you need."],
  ["Agree the plan", "We come back with what we would build, the price and your choice of payment plan."],
  ["We build", "Work starts when the first payment arrives."],
  ["It’s yours", "We hand over the finished product and you make the final payment."],
] as const;

/** The site's pages, as the menu, the footer, the site map and search all show them. */
export const PAGES = [
  { href: "/services", name: "Services", about: "Websites, online shops, web apps, business systems and automation.", group: "What we do" },
  { href: "/industries", name: "Industries", about: "What we would build for a business like yours.", group: "What we do" },
  { href: "/how-we-work", name: "How we work", about: "The steps, the rules and when we’re not the right fit.", group: "What we do" },
  { href: "/pricing", name: "Pricing", about: "Every package and extra with its price, and a calculator that shows each payment.", group: "What we do" },
  { href: "/apply", name: "Plan your project", about: "Tap your way through a short form and watch the price add up.", group: "What we do" },
  { href: "/work", name: "Portfolio", about: "Projects we have built, with pictures and links to try them.", group: "Company" },
  { href: "/about", name: "About", about: "Why Justtechhub exists and who leads it.", group: "Company" },
  { href: "/careers", name: "Careers", about: "Introduce yourself if you’d like to build with us.", group: "Company" },
  { href: "/insights", name: "Guides and news", about: "Plain advice on planning and paying for software.", group: "Help" },
  { href: "/faq", name: "FAQ", about: "Short answers about cost, payment and getting started.", group: "Help" },
  { href: "/contact", name: "Contact", about: "Start a project, or reach us about anything else.", group: "Help" },
  { href: "/privacy", name: "Privacy", about: "What this site collects, and why.", group: "Legal" },
  { href: "/terms", name: "Terms", about: "The rules for using this site and hiring us.", group: "Legal" },
  { href: "/accessibility", name: "Accessibility", about: "How this site is built for everyone to use.", group: "Legal" },
] as const;
