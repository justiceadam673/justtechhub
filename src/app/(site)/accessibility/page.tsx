import type { Metadata } from "next";
import { LegalPage } from "@/components/site/LegalPage";

export const metadata: Metadata = { title: "Accessibility", description: "How the Justtechhub website is built so that everyone can use it." };

const TEXT = `## What we have done
- Every page can be used with a keyboard alone, and shows where you are
- If your device is set to reduce motion, the blocks stand still
- The moving pictures are decoration, so nothing you need is only in them
- Form fields have names that screen readers can read out
- Pages fit small phones without scrolling sideways

## What may still be hard
The products in our portfolio are separate websites, and we have not checked each one against the same list.

## Tell us
If something here is hard to use, tell us on the contact page. Say which page it was and what device you were on.`;

export default function AccessibilityPage() {
  return <LegalPage title="Accessibility" lede="This site should work for you, however you use the web." updated="23 December 2026" text={TEXT} />;
}
