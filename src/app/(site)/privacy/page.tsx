import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";

export const metadata: Metadata = { title: "Privacy", description: "What the Justtechhub website collects, why, and how to have it removed." };

const TEXT = `## What we collect
Only what you type into a form on this site:

- When you start a project: your name, the problem, your email or phone number, and your business if you give it
- When you plan a project: your answers about your business and what you want built, with your name and your email or phone number
- When you sign an agreement: your full name, your address, your signature, the time, your internet address and the kind of device and browser you used
- When you pay online: your email address, the amount, and how and when you paid
- When you send a message: your name, your message, and your email or phone number
- When you ask for new guides: your email address

## What we use it for
To reply to you, to do the work you hire us for, to show who signed an agreement and when, and to send new guides if you asked for them. We don’t sell your details.

## If we wrote to your business first
We look for businesses we could help on Overture Maps, a public map of businesses, and may write to the phone number or email address listed there. We may also open the website listed there to see what could work better, and answer work that people have posted publicly. We keep the business’s name, address, listed contact details and links, and a note of when we wrote. Reply STOP, or tell us through the contact page, and we won’t write again. We then keep only what we need to remember that.

## Cookies and tracking
This site sets no cookies for visitors and has no advertising or analytics trackers. Staff get one cookie when they sign in to the private office.

## Your half-finished form
While you plan a project, your answers are saved in your own browser so you can come back to them. Your name, email and phone number aren’t saved there. The saved answers are removed once you send the form.

## Paying online
You pay on a page run by Paystack. We give Paystack your email address, the amount and what it is for. Your card and bank details go to Paystack only, and we never see them.

## Stopping abuse
When you send a form, we store your internet address with a count of how many forms came from it. This stops one person from flooding the site. The count stops applying after an hour and is cleared later.

## Where it is kept
In our database. When you send a form, we also email ourselves a copy of the main details so we can reply quickly. The companies that host this website and its database, and the ones that carry our email, handle it for us.

## Your choices
You can ask what we hold about you, ask us to correct it, or ask us to delete it. You can also ask to be taken off the list for guides. Use the contact page and tell us which email or phone number you used.`;

export default function PrivacyPage() {
  return <LegalPage title="Privacy" lede="What this site collects, and why." updated="23 December 2026" text={TEXT} />;
}
