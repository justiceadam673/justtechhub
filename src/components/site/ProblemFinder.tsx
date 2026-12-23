"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { INDUSTRIES, PROBLEM_IDS, PROBLEMS, type ProblemId, SERVICES } from "@/lib/offer";
import { workById } from "@/lib/work";

/** One sentence with two choices. The answer changes as you change it, and carries over to the enquiry form. */
export function ProblemFinder() {
  const [who, setWho] = useState(INDUSTRIES[0].id);
  const [what, setWhat] = useState<ProblemId>("orders");
  const business = INDUSTRIES.find((i) => i.id === who)!;
  const service = SERVICES.find((s) => s.id === PROBLEMS[what].service)!;
  const example = workById(business.example);

  return (
    <section className="finder">
      <h2>
        <span>I run </span>
        <select aria-label="Your business" value={who} onChange={(e) => setWho(e.target.value)}>
          {INDUSTRIES.map((i) => (
            <option key={i.id} value={i.id}>
              {i.says}
            </option>
          ))}
        </select>
        <span> and </span>
        <select aria-label="Your problem" value={what} onChange={(e) => setWhat(e.target.value as ProblemId)}>
          {PROBLEM_IDS.map((id) => (
            <option key={id} value={id}>
              {PROBLEMS[id].label}
            </option>
          ))}
        </select>
      </h2>
      <div className="finder-answer" aria-live="polite">
        <div key={`${who}-${what}`}>
          <p className="finder-build">{business.build[what]}</p>
          <p>
            <Link href={`/contact?business=${who}&problem=${what}`} className="button">
              Ask us to build this
            </Link>
            <Link href={`/services#${service.id}`}>More on {service.name.toLowerCase()}</Link>
          </p>
        </div>
        <a key={example.id} className="finder-example" href={example.url} target="_blank" rel="noreferrer">
          <Image src={example.image} alt="" width={1120} height={700} sizes="(max-width: 899px) 90vw, 420px" />
          <span>
            <strong>{example.name}</strong> is one we built. Open it.
          </span>
        </a>
      </div>
    </section>
  );
}
