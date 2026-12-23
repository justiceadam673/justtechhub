"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { FOUNDER, type Work } from "@/lib/work";
import { WorkPicture } from "./WorkPicture";

const COLS = 8;
const ROWS = 9;

/** The founder's photo, uncovered block by block, and a row of finished products that turn to face you as they pass. */
export function Founder({ works }: { works: Work[] }) {
  const portrait = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const el = portrait.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.add("covered");
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.classList.add("open");
        watcher.disconnect();
      },
      { threshold: 0.45 },
    );
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);

  const move = (direction: number) => {
    const el = rail.current!;
    el.scrollBy({ left: direction * (el.firstElementChild!.clientWidth + 28), behavior: "smooth" });
  };

  return (
    <section id="portfolio" className="founder" aria-labelledby="founder-title">
      <div className="founder-intro">
        <div className="portrait" ref={portrait}>
          <Image src="/work/adam-justice.webp" alt={FOUNDER.name} width={800} height={960} sizes="(max-width: 899px) 45vw, 260px" />
          <div aria-hidden="true">
            {Array.from({ length: COLS * ROWS }, (_, i) => {
              const x = i % COLS;
              const y = Math.floor(i / COLS);
              // Blocks leave from the bottom corner upwards, with a little unevenness.
              const order = x + (ROWS - 1 - y) + ((i * 7) % 5) * 0.6;
              return <i key={i} style={{ transitionDelay: `${(order * 0.055).toFixed(2)}s` }} />;
            })}
          </div>
        </div>
        <div>
          <h2 id="founder-title">Led by {FOUNDER.name}</h2>
          <p>Founder of Justtechhub.{works.length > 0 && " Here are some products Adam has already built. Open any of them."}</p>
          <div className="founder-links">
            <p>
              <Link href="/work">See the whole portfolio</Link>
              <a href={FOUNDER.github} target="_blank" rel="noreferrer">
                See the code on GitHub
              </a>
            </p>
            <div hidden={!works.length}>
              <button type="button" onClick={() => move(-1)} aria-label="Previous products">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M15 5l-7 7 7 7" />
                </svg>
              </button>
              <button type="button" onClick={() => move(1)} aria-label="More products">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
      <ul className="work-rail" ref={rail}>
        {works.map((w) => (
          <li key={w.id}>
            <Link href={`/work/${w.slug}`}>
              <WorkPicture work={w} sizes="(max-width: 899px) 78vw, 480px" />
              <strong>{w.name}</strong>
              <span>{w.what}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
