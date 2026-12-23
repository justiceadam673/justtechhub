import assert from "node:assert/strict";
import { test } from "node:test";
import { type Alert, explainFailure, writeAlert } from "../src/lib/alert-email.ts";

const alert = (changes: Partial<Alert> = {}): Alert => ({
  subject: "New enquiry from Ada",
  path: "/admin/leads/7",
  button: "Open the lead",
  rows: [["Email", "ada@example.com"], ["Phone", ""]],
  words: "We lose orders.",
  ...changes,
});

test("an alert says who wrote, what they said and where to open it", () => {
  const { subject, text, html } = writeAlert(alert(), "https://site.test");
  assert.equal(subject, "New enquiry from Ada");
  for (const body of [text, html]) {
    assert.ok(body.includes("ada@example.com"));
    assert.ok(body.includes("We lose orders."));
    assert.ok(body.includes("https://site.test/admin/leads/7"));
    assert.ok(!body.includes("Phone"));
  }
});

test("what a stranger types can't add code to the email or lines to its subject", () => {
  const nasty = `<a href="https://bad.test">x</a>`;
  const { subject, html } = writeAlert(alert({ subject: `New enquiry from Ada\r\nBcc: ${nasty}`, rows: [["Name", nasty]], words: nasty }), "https://site.test");
  assert.ok(!/[\r\n]/.test(subject));
  assert.ok(!html.includes("<a href=\"https://bad.test"));
  assert.equal(html.match(/<a /g)?.length, 1);
});

test("the usual setup mistakes are explained", () => {
  assert.match(explainFailure(401, "API key is invalid"), /RESEND_API_KEY/);
  assert.match(explainFailure(403, "You can only send testing emails to your own email address (a@b.c)."), /signed up to Resend/);
  assert.match(explainFailure(429, "You have exceeded your daily email sending quota."), /limit/);
});
