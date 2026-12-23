import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = { title: "Page not found", alternates: { canonical: null } };

export default function NotFound() {
  return (
    <main className="lost">
      <Link href="/" aria-label="Justtechhub home">
        <Logo />
      </Link>
      <div>
        <h1>We build things. This isn’t one of them.</h1>
        <p className="lede">The page you wanted isn’t here. It may have moved.</p>
        <p>
          <Link className="button" href="/">
            Go to the home page
          </Link>
          <Link href="/search">Search the site</Link>
        </p>
      </div>
    </main>
  );
}
