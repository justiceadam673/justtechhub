import type { Package } from "./types";

/** From the company's Website Pricing Guide, with the prices in MARKET_PRICES moved to what Nigerian agencies charge. These fill an empty database; after that the prices are changed under Packages. */
export const PRICE_GROUPS = {
  design: "Design and branding",
  content: "Words, pictures and video",
  features: "Features",
  connect: "Connections to other services",
  ai: "AI",
  marketing: "Search and marketing",
  setup: "Setup and speed",
  security: "Security and privacy",
  support: "Training and support",
  care: "Monthly care after launch",
} as const;
export type PriceGroup = keyof typeof PRICE_GROUPS;

export interface PriceItem {
  code: string;
  grp: PriceGroup;
  name: string;
  detail: string;
  price_minor: number;
  /** A starting price, for work that has to be scoped first. */
  price_from: boolean;
}

const naira = (amount: number) => amount * 100;

const pack = (sort: number, name: string, tagline: string, price: number, features: string, delivery: string, price_from = false): Package => ({
  id: sort,
  code: `P${sort}`,
  name,
  tagline,
  price_minor: naira(price),
  price_from,
  features,
  delivery,
  published: true,
  is_placeholder: false,
  sort,
});

export const STARTER_PACKAGES: Package[] = [
  pack(1, "Landing Page", "One page with one job: getting people to contact you.", 250_000, "1 page\nContact form\nBasic setup for Google\nLinks to your social media", "1 to 2 weeks"),
  pack(2, "Starter Website", "A proper home online for a business that is getting going.", 450_000, "Up to 5 pages\nBuilt on a ready-made design\nContact form\nYou can change the content yourself", "2 to 3 weeks"),
  pack(3, "Business Website", "Room for everything you offer, and a blog to bring people in.", 850_000, "Up to 10 pages\nBlog\nWhatsApp button\nBasic setup for Google\nYou can change the content yourself", "3 to 5 weeks"),
  pack(4, "Corporate Website", "For an organisation with a lot to say, designed only for you.", 1_800_000, "Up to 20 pages\nCustom design\nBlog\nNewsletter signup", "6 to 10 weeks"),
  pack(5, "Online Store", "A shop that takes orders while you sleep.", 1_500_000, "Up to 50 products\nBasket and checkout\nOrder emails\n1 online payment company", "5 to 8 weeks"),
  pack(6, "Custom Web App", "Portals, marketplaces and systems built around how you work.", 3_000_000, "Designed from your process\nDifferent screens for different people\nFinal price after a paid discovery workshop", "10 weeks or more", true),
];

const item = (code: string, grp: PriceGroup, name: string, price: number, detail: string, price_from = false): PriceItem => ({
  code,
  grp,
  name,
  detail,
  price_minor: naira(price),
  price_from,
});

export const STARTER_PRICES: PriceItem[] = [
  item("D1", "design", "Logo design", 168_000, "3 concepts, 2 revision rounds, source files."),
  item("D2", "design", "Brand guideline", 280_000, "Colors, fonts, usage rules, social templates."),
  item("D3", "design", "Custom UI/UX design", 420_000, "Figma design for up to 5 unique pages (replaces template)."),
  item("D4", "design", "Extra page", 56_000, "Per additional standard page beyond the package."),
  item("D5", "design", "Extra design revision round", 70_000, "Per additional round beyond those included."),
  item("D6", "design", "Animations & interactions", 210_000, "Scroll effects, micro-interactions, sliders."),
  item("C1", "content", "Copywriting", 42_000, "Per page, written from client brief."),
  item("C2", "content", "Professional photography", 180_000, "Half-day shoot (Lagos), edited images."),
  item("C3", "content", "Promo video", 560_000, "Up to 60 seconds, edited, with captions."),
  item("C4", "content", "Content migration", 112_000, "Per 25 pages or products moved from old site."),
  item("C5", "content", "Legal pages (templates)", 84_000, "Privacy Policy, Terms, Cookie Policy, tailored to the business."),
  item("C6", "content", "Stock image sourcing", 56_000, "Curated, licensed image set for the site."),
  item("F1", "features", "User registration & login", 350_000, "Email sign-up, login, password reset, user profile."),
  item("F2", "features", "Social login", 112_000, "Google / Facebook sign-in."),
  item("F3", "features", "Booking / appointment system", 560_000, "Calendar, time slots, confirmations, reminders."),
  item("F4", "features", "Blog / news section", 140_000, "Categories, tags, author pages (if not in package)."),
  item("F5", "features", "Advanced search & filters", 280_000, "Search, filter and sort across products or listings."),
  item("F6", "features", "Custom form", 56_000, "Per form, with validation and email notification."),
  item("F7", "features", "Live chat widget", 84_000, "Third-party widget setup (Tawk.to, Crisp, etc.)."),
  item("F8", "features", "WhatsApp integration", 70_000, "Click-to-chat button and pre-filled messages."),
  item("F9", "features", "Custom admin dashboard", 1_120_000, "Manage users, content and orders from one panel."),
  item("F10", "features", "User roles & permissions", 420_000, "Different access levels (admin, staff, vendor, customer)."),
  item("F11", "features", "Additional language", 280_000, "Per extra language (translation not included)."),
  item("F12", "features", "Multi-currency", 210_000, "Naira, dollar and others with conversion."),
  item("F13", "features", "Membership / subscription", 980_000, "Gated content, recurring billing, member area."),
  item("F14", "features", "Online course platform (LMS)", 1_400_000, "Courses, lessons, progress tracking, certificates."),
  item("F15", "features", "File upload / download portal", 210_000, "Secure document sharing for users."),
  item("F16", "features", "Map / store locator", 140_000, "Google Maps with multiple locations."),
  item("F17", "features", "Notifications", 210_000, "Email, SMS or push notification system."),
  item("F18", "features", "Reports & analytics dashboard", 560_000, "Sales, user and activity reports for admins."),
  item("F19", "features", "Inventory management", 420_000, "Stock levels, low-stock alerts, variants."),
  item("F20", "features", "Discount codes & coupons", 112_000, "Percentage, fixed and free-shipping codes."),
  item("F21", "features", "Shipping zones & delivery logic", 168_000, "Rates by state, city or weight."),
  item("F22", "features", "Extra product upload", 70_000, "Per additional 50 products with images."),
  item("I1", "connect", "Payment gateway", 100_000, "Per gateway: Paystack, Flutterwave, Stripe or PayPal."),
  item("I2", "connect", "Bank transfer flow", 140_000, "Transfer instructions with manual confirmation."),
  item("I3", "connect", "Email marketing integration", 112_000, "Mailchimp, Brevo, SendGrid and similar."),
  item("I4", "connect", "CRM integration", 350_000, "HubSpot, Zoho and similar, with lead sync."),
  item("I5", "connect", "Accounting / ERP integration", 700_000, "QuickBooks, Zoho Books, custom ERP."),
  item("I6", "connect", "Social media feeds & embeds", 84_000, "Instagram, YouTube, TikTok and X embeds."),
  item("I7", "connect", "Analytics & tracking setup", 140_000, "GA4, Search Console, Meta Pixel, tag manager."),
  item("I8", "connect", "Custom API integration", 420_000, "Per external API (client supplies documentation and keys)."),
  item("A1", "ai", "AI chatbot (FAQ)", 700_000, "Answers customer questions from the business’s own content."),
  item("A2", "ai", "AI chatbot with lead capture", 1_260_000, "Captures leads, hands over to WhatsApp or CRM."),
  item("A3", "ai", "AI content generator (admin)", 560_000, "Drafts product descriptions, blog outlines, meta tags."),
  item("A4", "ai", "AI search & recommendations", 840_000, "Smart search and “you may also like” suggestions."),
  item("A5", "ai", "AI document processing", 700_000, "Summarise or extract data from uploaded files."),
  item("A6", "ai", "Custom AI assistant / workflow", 2_100_000, "Tailored automation or agent. Starting price; scoped after discovery.", true),
  item("S1", "marketing", "On-page SEO setup", 210_000, "Meta tags, sitemap, robots, schema, image and speed basics."),
  item("S2", "marketing", "Keyword research & content plan", 168_000, "Target keywords and a 3-month content plan."),
  item("S3", "marketing", "Technical SEO audit", 420_000, "Full audit with prioritised fix list and implementation."),
  item("S4", "marketing", "301 redirect mapping", 140_000, "Up to 100 old URLs when migrating."),
  item("S5", "marketing", "Google Business Profile setup", 70_000, "Listing, categories, photos, verification support."),
  item("S6", "marketing", "Ad landing page", 150_000, "Per page, built for a Google or Meta campaign."),
  item("S7", "marketing", "Ad campaign setup", 210_000, "Google or Meta account, audiences and first campaign (ad spend not included)."),
  item("S8", "marketing", "Newsletter template & signup", 140_000, "Branded template and signup form."),
  item("T1", "setup", "Domain & hosting setup", 84_000, "Registration, DNS, hosting configuration, SSL, business email connection."),
  item("T2", "setup", "Staging environment", 84_000, "Private test copy of the site for safe updates."),
  item("T3", "setup", "Automated backup setup", 70_000, "Scheduled off-site backups with restore test."),
  item("T4", "setup", "Performance optimisation", 168_000, "Caching, image compression, Core Web Vitals tuning."),
  item("T5", "setup", "Accessibility (WCAG AA)", 350_000, "Audit and fixes for accessibility compliance."),
  item("T6", "setup", "Website platform migration", 280_000, "Move site from another platform or host."),
  item("L1", "security", "Security hardening", 168_000, "Firewall, spam protection, 2FA, login limits."),
  item("L2", "security", "Cookie consent banner", 56_000, "Consent banner with preference management."),
  item("L3", "security", "Data-protection setup (NDPA/GDPR)", 210_000, "Consent forms, data handling checklist. Not legal advice."),
  item("L4", "security", "Activity logs", 210_000, "Track admin and user actions for audit."),
  item("R1", "support", "Staff training session", 84_000, "2 hours live, recorded for later."),
  item("R2", "support", "Video tutorials & handover docs", 168_000, "Screen-recorded guides and admin manual."),
  item("R3", "support", "Extended support (90 days)", 210_000, "Bug fixes and small tweaks after the included 30 days."),
  item("M1", "care", "Basic care", 45_000, "Backups, updates, uptime monitoring and 1 hour of changes a month."),
  item("M2", "care", "Standard care", 90_000, "Everything in Basic, plus security scans, 3 hours of changes and a monthly report."),
  item("M3", "care", "Premium care", 200_000, "Everything in Standard, plus 8 hours of changes, priority response and SEO health checks."),
  item("M4", "care", "Monthly SEO", 420_000, "Content, link building and reporting."),
];

/** What other companies charge the client directly. Estimates, so they are shown as a range and never added to a price. */
export const RUNNING_COSTS = [
  { name: "Web address ending in .com", low: naira(16_800), high: naira(28_000), per: "a year" },
  { name: "Web address ending in .ng", low: naira(14_000), high: naira(42_000), per: "a year" },
  { name: "Hosting for a small site", low: naira(84_000), high: naira(210_000), per: "a year" },
  { name: "Hosting for a store or app", low: naira(28_000), high: naira(84_000), per: "a month" },
  { name: "Business email", low: naira(4_200), high: naira(11_200), per: "a month for each person" },
  { name: "AI features", low: naira(14_000), high: naira(70_000), per: "a month, depending on use" },
];

/** Guide prices that sat outside what good Nigerian agencies charged in December 2026: code, the guide's price, the new one. */
export const MARKET_PRICES: [code: string, from: number, to: number][] = [
  ["P1", naira(350_000), naira(250_000)],
  ["P2", naira(630_000), naira(450_000)],
  ["P3", naira(1_260_000), naira(850_000)],
  ["P4", naira(2_520_000), naira(1_800_000)],
  ["P5", naira(2_100_000), naira(1_500_000)],
  ["P6", naira(4_900_000), naira(3_000_000)],
  ["I1", naira(210_000), naira(100_000)],
  ["C2", naira(280_000), naira(180_000)],
  ["S6", naira(210_000), naira(150_000)],
  ["M1", naira(56_000), naira(45_000)],
  ["M2", naira(140_000), naira(90_000)],
  ["M3", naira(350_000), naira(200_000)],
];
