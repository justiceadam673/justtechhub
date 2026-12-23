"use client";

import { useEffect, useRef } from "react";

/** The company name across the page. Letters near the pointer grow wide and the others make room. */
export function StretchWord({ word }: { word: string }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const letters = [...el.querySelectorAll<HTMLElement>("span")];
    const now = letters.map(() => 78);
    let x: number | null = null;
    let frame = 0;
    let visible = false;

    const tick = (time: number) => {
      const box = el.getBoundingClientRect();
      // With no pointer over it, a slow wave runs through the word.
      const centre = x ?? box.left + box.width * (0.5 + 0.5 * Math.sin(time / 1700));
      letters.forEach((letter, i) => {
        const at = box.left + ((i + 0.5) / letters.length) * box.width;
        const near = Math.exp(-(((at - centre) / (box.width * 0.13)) ** 2));
        const goal = 58 + near * 88;
        now[i] += (goal - now[i]) * 0.12;
        letter.style.fontVariationSettings = `"wdth" ${now[i].toFixed(1)}, "wght" ${(620 + near * 260).toFixed(0)}`;
      });
      if (visible) frame = requestAnimationFrame(tick);
    };
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(frame);
      if (visible) frame = requestAnimationFrame(tick);
    });
    watcher.observe(el);
    const move = (e: PointerEvent) => (x = e.clientX);
    const leave = () => (x = null);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div className="stretch-word" ref={root} role="img" aria-label={word}>
      {[...word].map((letter, i) => (
        <span key={i} aria-hidden="true">
          {letter}
        </span>
      ))}
    </div>
  );
}
