/** Turns a listed number into the digits WhatsApp needs. A number with no country code is taken as Nigerian. */
export function whatsappNumber(phone: string): string | null {
  const first = phone.split(/[;,/]/)[0].trim();
  const digits = first.replace(/\D/g, "");
  if (first.startsWith("+")) return digits.length >= 8 ? digits : null;
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("234") && digits.length === 13) return digits;
  if (digits.startsWith("0") && digits.length === 11) return `234${digits.slice(1)}`;
  return null;
}

export function firstMessage(lead: { name: string; business: string; source: string }, company: string): string {
  if (lead.source === "Outreach") {
    const who = lead.business || lead.name;
    return `Hello, I'm writing from ${company}. We build websites and software for businesses. I came across ${who} and wondered: what is the one thing in running it that takes too much of your time? If it is something software can fix, I'd like to show you how.`;
  }
  return `Hello ${lead.name.split(" ")[0]}, thank you for contacting ${company}. I'd like to understand the problem properly. When is a good time to talk?`;
}

/** A web search for a business whose map entry has no phone or email. It opens in the owner's own browser, so it costs nothing. */
export const contactSearch = (name: string, place: string) =>
  `https://www.google.com/search?q=${encodeURIComponent(`"${name.replace(/"/g, "")}" ${place} phone number`)}`;
