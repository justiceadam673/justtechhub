import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chooseGigs, contractsFinderPage, findContacts, hnComments, isSoftware, pickThreads, postSearch, readContractsFinder, readDay, readHackerNews, readWorldBank, titleOf,
  worldBankNotices, worldPhone,
} from "../src/lib/gigs.ts";
import { DEFAULT_TEMPLATES, draftMessage, type Kit, type Recipient, STOP_LINE, templatesFor } from "../src/lib/sales-message.ts";
import { readFailure, readPage, readStatus, worstFirst } from "../src/lib/site-check.ts";
import { STARTER_WORK } from "../src/lib/work.ts";

const TODAY = "2026-12-28";

test("contact details are found however they are written", () => {
  assert.equal(findContacts("Write to jane [at] acme [dot] co").email, "jane@acme.co");
  assert.equal(findContacts("mail jane.d at acme dot com please").email, "jane.d@acme.com");
  assert.equal(findContacts("Email Jobs@Acme.com.").email, "jobs@acme.com");
  assert.equal(findContacts("I need a website. Call 0803 123 4567").phone, "0803 123 4567");
  assert.equal(findContacts("Call +44 (0)20 7946 0958 now").phone, "+44 (0)20 7946 0958");
  assert.equal(findContacts("chat https://wa.me/2348031234567").phone, "+2348031234567");
  assert.deepEqual(findContacts("Budget 150000 to 2026, see https://a.com/08031234567 at noon"), { email: "", phone: "" });
});

test("a foreign number is never taken for a Nigerian one", () => {
  assert.equal(worldPhone("01234 567890", "United Kingdom"), "+441234567890");
  assert.equal(worldPhone("0712345678", "Kenya"), "+254712345678");
  assert.equal(worldPhone("254712345678", "Kenya"), "+254712345678");
  assert.equal(worldPhone("08031234567", "Nigeria"), "08031234567");
  assert.equal(worldPhone("08031234567", "Atlantis"), "");
});

test("a copied post is named by what it asks for", () => {
  assert.equal(titleOf("Good morning all\nI need someone to build a school website. Call 0803 000 0001"), "I need someone to build a school website");
  assert.equal(titleOf("Website job"), "Website job");
});

test("days are read in each source's form", () => {
  assert.equal(readDay("22-Dec-2026"), "2026-12-22");
  assert.equal(readDay("2026-12-22T10:00:00Z"), "2026-12-22");
  assert.equal(readDay("soon"), null);
});

const comment = (id: number, text: string, parent = 1) => ({ objectID: String(id), author: "a", parent_id: parent, comment_text: text, created_at: "2026-12-02T10:00:00Z" });

test("only people who want freelancers or contractors are taken from Hacker News", () => {
  const threads = pickThreads({
    hits: [
      { objectID: "9", title: "Ask HN: Freelancer? Seeking freelancer? (November 2026)", created_at: "2026-11-02", num_comments: 20 },
      { objectID: "1", title: "Ask HN: Freelancer? Seeking freelancer? (December 2026)", created_at: "2026-12-01", num_comments: 20 },
      { objectID: "8", title: "Ask HN: Freelancer? Seeking freelancer? (December 2026)", created_at: "2026-12-02", num_comments: 1 },
      { objectID: "2", title: "Ask HN: Who is hiring? (December 2026)", created_at: "2026-12-01" },
    ],
  });
  assert.deepEqual(threads, { freelance: ["1", "9"], contract: ["2"] });
  const freelance = hnComments.parse({
    hits: [
      comment(10, "SEEKING FREELANCER | Remote<p>We need a Next.js developer for our shop&#x27;s site. hi@shop.com"),
      comment(11, "SEEKING WORK | Lagos | me@me.com"),
      comment(12, "SEEKING FREELANCER | Remote | no agencies please | a@b.com"),
      comment(13, "SEEKING FREELANCER reply", 10),
    ],
  });
  const gigs = readHackerNews(freelance, "1", "freelance");
  assert.deepEqual(gigs.map((g) => [g.title, g.email, g.place]), [["We need a Next.js developer for our shop's site. hi@shop.com", "hi@shop.com", "Remote"]]);
  const hiring = hnComments.parse({
    hits: [
      comment(20, 'Acme (<a href="https:&#x2F;&#x2F;acme.com">https:&#x2F;&#x2F;acme.com</a>) | Developer | Contract | REMOTE<p>jobs@acme.com', 2),
      comment(21, "Big Co | Engineer | Full-time | x@big.co", 2),
      comment(23, 'Shop | Web Developer | Full-time | hr@shop.co<p>Contractors are welcome too.', 2),
      comment(24, 'Calls | Sales Rep for software | Contract | hr@calls.co', 2),
      comment(22, "Chain | Smart contract engineer | Full-time | x@chain.co", 2),
    ],
  });
  assert.deepEqual(readHackerNews(hiring, "2", "contract").map((g) => [g.who, g.email]), [["Acme", "jobs@acme.com"], ["Shop", "hr@shop.co"]]);
});

test("open software tenders are taken from the World Bank, with a number that can be reached", () => {
  const notice = { id: "OP1", notice_type: "Request for Expression of Interest", noticedate: "20-Dec-2026", submission_deadline_date: "2027-01-15T00:00:00Z", project_ctry_name: "Kenya", bid_description: "Development of a web portal for farmers", contact_organization: "Ministry", contact_email: "p@go.ke", contact_phone_no: "0712345678" };
  const read = (changes: object) => readWorldBank(worldBankNotices.parse({ procnotices: [{ ...notice, ...changes }] }), TODAY);
  assert.deepEqual(read({}).map((g) => [g.who, g.phone, g.closes, g.posted]), [["Ministry", "+254712345678", "2027-01-15", "2026-12-20"]]);
  assert.equal(read({ submission_deadline_date: "2026-12-01" }).length, 0);
  assert.equal(read({ submission_deadline_date: null }).length, 0);
  assert.equal(read({ notice_type: "Contract Award" }).length, 0);
  assert.equal(read({ bid_description: "Supply of tractors" }).length, 0);
});

test("UK tenders keep the buyer's contact and the ones for software", () => {
  const id = "b5d6201c-09b0-47ae-bf21-c2e04423e879";
  const release = (code: string, title: string) => ({
    id: `${id}-924619`, date: "2026-12-16T02:29:50Z",
    tender: { title, description: "D", classification: { id: code }, tenderPeriod: { endDate: "2027-01-10T10:00:00Z" }, value: { amount: 20000, currency: "GBP" } },
    parties: [{ name: "Council", roles: ["buyer"], contactPoint: { name: "Jo", email: "jo@council.gov.uk", telephone: "01234 567890" } }],
  });
  const read = (r: object) => readContractsFinder(contractsFinderPage.parse({ releases: [r] }), TODAY);
  assert.deepEqual(read(release("72000000", "Booking service")).map((g) => [g.email, g.phone, g.link]), [
    ["jo@council.gov.uk", "+441234567890", `https://www.contractsfinder.service.gov.uk/Notice/${id}`],
  ]);
  assert.equal(read(release("39522500", "Tents")).length, 0);
  assert.equal(read(release("39522500", "New website")).length, 1);
});

test("software work is told apart from other work", () => {
  for (const yes of ["Website redesign", "Consultancy for an ERP", "Mobile application for farmers", "Management Information System"]) assert.ok(isSoftware(yes), yes);
  for (const no of ["Road works", "Approval of plans", "Supply of rapid tests", "Capital works", "Supply of 2,500 desktops with software"]) assert.ok(!isSoftware(no), no);
});

test("posts are filtered, never shown twice, and need a way to answer", () => {
  const base = { source: "hackernews" as const, kind: "freelance" as const, title: "Build an app", who: "", place: "Remote", text: "React", posted: "2026-12-02", closes: null, link: "", email: "a@b.co", phone: "" };
  const gigs = [{ ...base, ref: "1" }, { ...base, ref: "1" }, { ...base, ref: "2", email: "" }, { ...base, ref: "3", posted: "2026-12-20", closes: "2026-12-27" }, { ...base, ref: "4", title: "Build an app again", posted: "2026-12-20", phone: "+254712345678" }];
  const refs = (q: object) => chooseGigs(gigs, { kind: null, contact: "any", word: "", ...q }, TODAY).map((g) => g.ref);
  assert.deepEqual(refs({}), ["4", "1"]);
  assert.deepEqual(refs({ contact: "whatsapp" }), ["4"]);
  assert.deepEqual(refs({ word: "react APP" }), ["4", "1"]);
  assert.deepEqual(refs({ word: "drupal" }), []);
  assert.match(postSearch("Facebook", 'La"gos'), /site%3Afacebook\.com.*%22Lagos%22.*tbs=qdr%3Am/);
});

const page = (head: string, body: string) => `<html><head>${head}</head><body>${body}</body></html>`;
const PHONE = '<meta name="viewport" content="width=device-width">';

test("a website is only faulted for what its page shows", () => {
  assert.deepEqual(readPage(page(`<title>Bright Salon</title>${PHONE}`, "Welcome © 2015-2026 Bright"), 2026), []);
  assert.deepEqual(readPage(page("<title>Home</title>", "Hello &copy; 2019 Bright"), 2026), ["phone", "old", "untitled"]);
  assert.deepEqual(readPage(page(`<title>Bright</title>${PHONE}`, "Coming soon"), 2026), ["unfinished"]);
  assert.deepEqual(readPage(page(`<title>Bright</title>${PHONE}`, `New menu coming soon ${"words ".repeat(200)}`), 2026), []);
  assert.deepEqual(readPage('<html><head><meta http-equiv="refresh" content="0;url=/en"></head></html>', 2026), []);
  assert.equal(readStatus(404), "missing");
  assert.equal(readStatus(403), null);
  assert.equal(readFailure("ENOTFOUND"), "gone");
  assert.equal(readFailure("ETIMEDOUT"), null);
  assert.ok(worstFirst(["gone"], ["phone", "old"]) < 0);
});

test("each kind of lead gets the wording that suits it", () => {
  const kit: Kit = { templates: DEFAULT_TEMPLATES, offer: { percent: 10, days: 7 }, today: TODAY, sender: "Ada from Justtechhub", mailbox: null, siteUrl: "https://site.test", work: STARTER_WORK };
  const to: Recipient = { business: "Bright", kind: "beauty", hasWebsite: true, firstWritten: null };
  const gig = draftMessage("whatsapp", { ...to, gig: { title: "Need an app", kind: "freelance" } }, kit);
  assert.match(gig, /I saw your post: “Need an app”/);
  assert.ok(!gig.includes("10%") && !gig.includes(STOP_LINE) && !gig.includes("{"));
  assert.match(draftMessage("email", { ...to, gig: { title: "Portal", kind: "tender" } }, kit), /how to submit our offer/);
  const site = draftMessage("email", { ...to, faults: ["phone", "nonsense"] }, kit);
  assert.match(site, /- It isn’t set up for phone screens/);
  assert.ok(site.includes("10%") && site.endsWith(STOP_LINE) && !site.includes("{"));
  assert.equal(templatesFor({ ...to, faults: [] }, kit), DEFAULT_TEMPLATES);
});
