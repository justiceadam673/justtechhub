/** One email about something that arrived through the website. Everything in it except `path` may be typed by a stranger. */
export interface Alert {
  subject: string;
  /** Where the button leads, as a path on this site. */
  path: string;
  button: string;
  /** Lines with nothing in them are left out. */
  rows: [label: string, value: string][];
  /** The person's own words. */
  words: string;
  /** Replying to the alert writes to this address. */
  replyTo?: string;
}

const escapes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = (text: string) => text.replace(/[&<>"']/g, (c) => escapes[c]);

/** The alert as plain text and as HTML, with styles inline because email apps drop style sheets. */
export function writeAlert(alert: Alert, siteUrl: string) {
  const link = siteUrl + alert.path;
  const rows = alert.rows.filter(([, value]) => value);
  const subject = alert.subject.replace(/\s+/g, " ").trim().slice(0, 150);
  const text = [subject, rows.map(([label, value]) => `${label}: ${value}`).join("\n"), alert.words, `${alert.button}: ${link}`]
    .filter(Boolean)
    .join("\n\n");
  const html = `<!doctype html>
<html lang="en"><body style="margin:0;padding:24px;background:#f4f3fb;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#0d0b2b">
<div style="max-width:560px;margin:0 auto;padding:28px;background:#ffffff;border-radius:12px">
<h1 style="margin:0 0 20px;font-size:22px;line-height:1.3;overflow-wrap:anywhere">${escape(subject)}</h1>
<table role="presentation" style="border-collapse:collapse;width:100%">${rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 16px 6px 0;vertical-align:top;white-space:nowrap;color:#5d5b78">${escape(label)}</td><td style="padding:6px 0;width:100%;overflow-wrap:anywhere">${escape(value)}</td></tr>`,
    )
    .join("")}</table>
${alert.words ? `<p style="margin:20px 0;white-space:pre-wrap;overflow-wrap:anywhere">${escape(alert.words)}</p>` : ""}
<p style="margin:24px 0 0"><a href="${escape(link)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#2a1bf0;color:#ffffff;text-decoration:none;font-weight:bold">${escape(alert.button)}</a></p>
</div></body></html>`;
  return { subject, text, html };
}

/** What went wrong, in words the owner can act on. */
export function explainFailure(status: number, message: string): string {
  if (status === 401 || /api key/i.test(message)) return "Resend didn’t accept the key. Check RESEND_API_KEY in Vercel, then redeploy.";
  if (/testing emails/i.test(message))
    return "Without a domain of your own, Resend only sends to the email address you signed up to Resend with. Use that address here.";
  if (/quota/i.test(message)) return "Resend’s free limit has been reached, so no more alerts can go out for now.";
  return `Resend couldn’t send the email${message ? `: ${message}` : "."}`;
}
