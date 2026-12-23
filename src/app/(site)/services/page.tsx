import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHero } from "@/components/site/PageHero";
import { Invite } from "@/components/site/sections";
import { SERVICES } from "@/lib/offer";
import { workById } from "@/lib/work";

export const metadata: Metadata = {
  title: "Services",
  description: "Websites, online shops, web apps, business systems and automation, each built around the problem it has to end.",
};

export default function ServicesPage() {
  return (
    <>
      <PageHero
        colour="blue"
        picture="code"
        title="Five things we build. One reason to build them."
        lede="Every one starts with a problem that costs you time, money or customers."
      />
      <div className="deck">
        {SERVICES.map((s) => {
          const example = workById(s.example);
          return (
            <section key={s.id} id={s.id}>
              <div>
                <h2>{s.name}</h2>
                <p className="lede">{s.line}</p>
                <ul className="dots">
                  {s.gets.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
                <Link className="button" href="/contact">
                  Start a project
                </Link>
              </div>
              <a href={example.url} target="_blank" rel="noreferrer">
                <Image src={example.image} alt="" width={1120} height={700} sizes="(max-width: 899px) 90vw, 46vw" />
                <span>
                  <strong>{example.name}</strong> {example.what}
                </span>
              </a>
            </section>
          );
        })}
      </div>
      <Invite title="Not sure which one you need? Tell us what’s wrong." />
    </>
  );
}
