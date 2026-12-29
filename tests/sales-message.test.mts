import assert from "node:assert/strict";
import { test } from "node:test";
import { KINDS } from "../src/lib/map-data.ts";
import {
  contactKeys, DEFAULT_TEMPLATES, gmailLink, type Kit, mailLink, offerLine, senderName, STOP_LINE, unknownBlank, whatsappLink, withStopLine, writeMessage,
} from "../src/lib/sales-message.ts";
import { STARTER_WORK } from "../src/lib/work.ts";

const kit: Kit = { templates: DEFAULT_TEMPLATES, offer: { percent: 15, days: 7 }, today: "2026-12-23", sender: "Ada from Justtechhub", mailbox: null, siteUrl: "https://site.test", work: STARTER_WORK };
const salon = { business: "Bright Star", kind: "beauty", hasWebsite: false, firstWritten: null };

test("each kind of business gets its own reason and a project that suits it", () => {
  const messages = Object.keys(KINDS).map((kind) => writeMessage(DEFAULT_TEMPLATES.whatsapp, { ...salon, kind }, kit));
  assert.equal(new Set(messages).size, messages.length);
  for (const message of messages) {
    assert.match(message, /Bright Star/);
    assert.match(message, /https:\/\/site\.test\/work\//);
    assert.match(message, /15% off/);
    assert.doesNotMatch(message, /[{}]|undefined|\n{3}/);
  }
});

test("a message never says a business has no website when one is listed", () => {
  assert.match(writeMessage(DEFAULT_TEMPLATES.whatsapp, salon, kit), /no website listed/);
  assert.doesNotMatch(writeMessage(DEFAULT_TEMPLATES.whatsapp, { ...salon, hasWebsite: true }, kit), /no website/);
});

test("with no discount and no portfolio, the message has no holes", () => {
  for (const template of [DEFAULT_TEMPLATES.whatsapp, DEFAULT_TEMPLATES.email]) {
    const message = writeMessage(template, { ...salon, kind: null }, { ...kit, offer: { percent: 0, days: 7 }, work: [] });
    assert.doesNotMatch(message, /[{}]|undefined|\n{3}|% off|built:/);
  }
});

test("only projects shown on the website are named", () => {
  const work = STARTER_WORK.filter((w) => w.slug !== "eventhub");
  assert.doesNotMatch(writeMessage(DEFAULT_TEMPLATES.email, salon, { ...kit, work }), /eventhub/i);
});

test("a business name with braces is left as it is", () => {
  assert.equal(writeMessage("Hi {business}", { ...salon, business: "{offer} $& Ltd" }, kit), "Hi {offer} $& Ltd");
});

test("each business has a week from its first message to take the discount", () => {
  const offer = { percent: 15, days: 7 };
  assert.match(offerLine(offer, "2026-12-23"), /15% off.*30 Dec 2026/);
  assert.match(offerLine(offer, "2026-12-30", "2026-12-23"), /30 Dec 2026/);
  assert.equal(offerLine(offer, "2026-12-31", "2026-12-23"), "");
  assert.equal(offerLine({ percent: 0, days: 7 }, "2026-12-23"), "");
});

test("a wrong word in braces is caught", () => {
  assert.equal(unknownBlank("Hello {name}"), "name");
  assert.equal(unknownBlank("Hello {toString}"), "toString");
  for (const template of Object.values(DEFAULT_TEMPLATES)) assert.equal(unknownBlank(template), undefined);
});

test("links carry the whole message", () => {
  const text = withStopLine("Tom & Sons: 50% + more?\n\nBye");
  assert.ok(text.endsWith(STOP_LINE));
  assert.equal(new URL(whatsappLink("2348031234567", text)).searchParams.get("text"), text);
  const gmail = new URL(gmailLink("a+b@c.ng", "Hi & bye", text)).searchParams;
  assert.deepEqual([gmail.get("to"), gmail.get("su"), gmail.get("body")], ["a+b@c.ng", "Hi & bye", text]);
  assert.equal(new URL(mailLink("a@c.ng", "Hi & bye", text)).searchParams.get("body"), text.replace(/\n/g, "\r\n"));
});

test("an email address is never used as the sender's name", () => {
  assert.equal(senderName("a@b.ng", "Justtechhub"), "Justtechhub");
  assert.equal(senderName("Ada", "Justtechhub"), "Ada from Justtechhub");
});

test("someone who asked us to stop is recognised however their number is written", () => {
  const keys = contactKeys({ map_ref: "overture/1", phone: "0803 123 4567", email: "Ada@Shop.NG" });
  const again = contactKeys({ map_ref: "overture/2", phone: "+2348031234567", email: "ada@shop.ng" });
  assert.deepEqual(keys, ["overture/1", "2348031234567", "ada@shop.ng"]);
  assert.equal(again.filter((k) => keys.includes(k)).length, 2);
  assert.deepEqual(contactKeys({ map_ref: null, phone: "", email: "" }), []);
});
