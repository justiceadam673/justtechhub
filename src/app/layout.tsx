import type { Metadata, Viewport } from "next";
import { Anybody, Instrument_Sans } from "next/font/google";
import { SITE_URL } from "@/lib/site-url";
import "./globals.css";

const display = Anybody({ variable: "--font-display", subsets: ["latin"], axes: ["wdth"] });
const body = Instrument_Sans({ variable: "--font-body", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // Each page names itself as the one to list, without anything after a "?".
  alternates: { canonical: "./" },
  openGraph: { siteName: "Justtechhub", locale: "en_NG", type: "website" },
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
  title: { default: "Justtechhub: bring the problem, leave with the product", template: "%s | Justtechhub" },
  description:
    "Justtechhub is a software engineering company. We find the problem that is costing you, then design and build the website, app or system that ends it.",
};

export const viewport: Viewport = { themeColor: "#2A1BF0" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-NG" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
