/** What went wrong with an email, in words the sender can act on. Kept free of server code so that it can be tested on its own. */
export interface MailFailure {
  code?: string;
  command?: string;
  responseCode?: number;
  response?: string;
}

/** After sending has begun, only a refusal from Gmail proves that nothing went out. A connection that broke doesn't. */
export const surelyNotSent = (e: MailFailure) => Boolean(e.responseCode) || e.code === "EENVELOPE" || e.code === "EAUTH";

export function explainMailFailure(e: MailFailure, begun = true): string {
  const said = e.response ?? "";
  if (e.code === "EAUTH" || e.code === "ENOAUTH")
    return "Gmail didn’t accept the app password. Google cancels it when the account’s password changes. Make a new one, put it in Vercel as GMAIL_APP_PASSWORD, then redeploy.";
  if (/5\.4\.5|limit/i.test(said)) return "Gmail’s own daily limit has been reached. Wait a day before you send more.";
  if (/5\.7\.\d|spam|unsolicited/i.test(said)) return "Gmail blocked this email as unwanted mail. Stop sending for today, so that the account isn’t closed.";
  if (/5\.1\.\d/.test(said) || e.code === "EENVELOPE") return "Gmail says this email address doesn’t work.";
  if (begun && !surelyNotSent(e)) return "The connection to Gmail broke, so it may or may not have gone out. Look in Gmail’s Sent folder before you write again.";
  return "Gmail couldn’t be reached or didn’t take the email. Please try again in a few minutes.";
}
