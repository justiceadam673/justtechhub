import "server-only";
import nodemailer from "nodemailer";
import { explainMailFailure, type MailFailure, surelyNotSent } from "./gmail-rules";

/** The Gmail account that sales emails go out from, or null while none is connected. */
export const salesMailbox = () => (process.env.GMAIL_APP_PASSWORD?.trim() && process.env.GMAIL_ADDRESS?.trim().toLowerCase()) || null;

interface Email {
  to: string;
  /** The name shown beside the address. */
  from: string;
  subject: string;
  text: string;
  /** Adds the unsubscribe link that Gmail shows beside the sender. */
  canStop?: boolean;
}

/** Sends one email. Returns nothing when it went out, and otherwise what went wrong and whether it may still have gone. */
export async function sendFromGmail(email: Email): Promise<{ problem: string; maybeSent: boolean } | null> {
  const address = salesMailbox();
  if (!address) return { problem: "No Gmail account is connected yet.", maybeSent: false };
  const mailer = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    // Google shows the app password in groups with spaces between them.
    auth: { user: address, pass: process.env.GMAIL_APP_PASSWORD!.replace(/\s/g, "") },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  let begun = false;
  try {
    // Signing in first tells a failure before sending apart from one during it.
    await mailer.verify();
    begun = true;
    await mailer.sendMail({
      // As objects, so that an address with a comma in it can't become two.
      from: { name: email.from, address },
      to: { name: "", address: email.to },
      subject: email.subject,
      text: email.text,
      list: email.canStop ? { unsubscribe: `mailto:${address}?subject=STOP` } : undefined,
    });
    return null;
  } catch (error) {
    const failure = error as MailFailure;
    console.error("Sales email not sent:", failure.code, failure.command, failure.responseCode);
    return { problem: explainMailFailure(failure, begun), maybeSent: begun && !surelyNotSent(failure) };
  }
}
