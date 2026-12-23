import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";

export const metadata: Metadata = { title: "Terms", description: "The rules for using the Justtechhub website and how projects are agreed and paid for." };

const TEXT = `## Using this site
You may read this site, share links to it and contact us through it. Please don’t try to break it, get into the private office or send other people’s details without their permission.

## Guides
Our guides are general advice. Your own situation may need something different, so check before you rely on them.

## Packages and prices
The prices and estimates on this site are not a final offer, and don’t include VAT. The price of your project is the one we agree with you in writing.

## Projects
Each project has its own written agreement, which you can sign on this site. It counts once you have signed it and we have accepted it. It says what will be built, the full price and when each payment falls due. If that agreement and this page differ, the agreement counts.

## Payment
You choose a plan: 70% before work begins and 30% when it is done; or 50% before work begins, 30% when you approve the design and 20% before launch; or everything at the start, for 5% less. Work starts when the first payment has arrived in full. The product goes live after the last one.

## Links
Our portfolio links to other websites. Each has its own rules and its own privacy page.

## Changes
We may change this page. The date at the top shows when we last did.`;

export default function TermsPage() {
  return <LegalPage title="Terms" lede="The rules for using this site, and how projects are agreed." updated="23 December 2026" text={TEXT} />;
}
