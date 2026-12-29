import assert from "node:assert/strict";
import { test } from "node:test";
import { explainMailFailure, surelyNotSent } from "../src/lib/gmail-rules.ts";
import { keepStopLine, STOP_LINE } from "../src/lib/sales-message.ts";

test("Gmail's refusals are explained", () => {
  assert.match(explainMailFailure({ code: "EAUTH", responseCode: 535, response: "535-5.7.8 Username and Password not accepted" }), /app password/);
  assert.match(explainMailFailure({ code: "EMESSAGE", responseCode: 550, response: "550 5.4.5 Daily user sending limit exceeded" }), /daily limit/);
  assert.match(explainMailFailure({ code: "EMESSAGE", responseCode: 550, response: "550-5.7.1 likely unsolicited mail" }), /blocked/);
  assert.match(explainMailFailure({ code: "EENVELOPE", responseCode: 550, response: "550 5.1.1 no such user" }), /address doesn’t work/);
  assert.match(explainMailFailure({ code: "ETIMEDOUT", command: "CONN" }, false), /try again/);
});

test("an email that may have gone out is never called unsent", () => {
  assert.equal(surelyNotSent({ code: "ETIMEDOUT", command: "DATA" }), false);
  assert.match(explainMailFailure({ code: "ESOCKET" }), /Sent folder/);
  // What nodemailer reports when the line drops right after the message.
  assert.equal(surelyNotSent({ code: "ECONNECTION", command: "CONN" }), false);
  assert.equal(surelyNotSent({ code: "EMESSAGE", responseCode: 550 }), true);
});

test("the way to stop can't be left out of an email sent from here", () => {
  assert.ok(keepStopLine("Hello").endsWith(STOP_LINE));
  assert.equal(keepStopLine("Hello. Reply STOP to end this. "), "Hello. Reply STOP to end this.");
});
