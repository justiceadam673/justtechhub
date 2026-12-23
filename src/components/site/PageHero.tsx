"use client";

import { useEffect, useRef } from "react";
import type { BlockScene } from "./block-scene";
import { colourHeader, resetHeader } from "./header-colour";
import type { Picture } from "./shapes";

const COLOURS = {
  blue: ["#2A1BF0", "#FFFFFF", "#FF5A1F"],
  ink: ["#0D0B2B", "#FFFFFF", "#FF5A1F"],
  orange: ["#FF5A1F", "#0D0B2B", "#0D0B2B"],
  sky: ["#DDE2FF", "#0D0B2B", "#FF5A1F"],
} as const;

/** The opening of an inner page. With a picture, blocks build it, then turn into the logo as you scroll away. */
export function PageHero({
  colour,
  picture,
  title,
  lede,
  children,
}: {
  colour: keyof typeof COLOURS;
  picture?: Picture;
  title: string;
  lede?: string;
  children?: React.ReactNode;
}) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = root.current!;
    let scene: BlockScene | null = null;
    let cancelled = false;
    let onScreen = true;

    const update = () => {
      const { bottom, height } = el.getBoundingClientRect();
      if (!height) return; // already off the page, while the next one opens
      const [, text, dot] = COLOURS[colour];
      if (bottom < 80) colourHeader("#FFFFFF", "#0D0B2B", "#FF5A1F");
      else colourHeader("transparent", text, dot);
      scene?.setScene(Math.min(1, Math.max(0, 1 - bottom / height) * 1.5));
    };
    const run = () => (onScreen && !document.hidden ? scene?.start() : scene?.stop());
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !canvas.current) return;
      const box = canvas.current.getBoundingClientRect();
      if (e.clientY > box.bottom) scene?.clearPointer();
      else scene?.setPointer(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2);
    };
    const watcher = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      run();
    });

    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    if (picture) {
      watcher.observe(el);
      addEventListener("pointermove", move, { passive: true });
      document.addEventListener("visibilitychange", run);
      Promise.all([import("./block-scene"), import("./shapes")])
        .then(([{ BlockScene }, { pictureShape }]) => {
          if (cancelled) return;
          const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
          scene = new BlockScene(canvas.current!, still, pictureShape(picture));
          update();
          run();
        })
        .catch(() => {
          // No WebGL on this device: the words stand on their own.
        });
    }

    return () => {
      cancelled = true;
      watcher.disconnect();
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
      removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", run);
      scene?.dispose();
      resetHeader();
    };
  }, [colour, picture]);

  const [background, text] = COLOURS[colour];
  return (
    <section
      ref={root}
      className={picture ? "page-hero with-picture" : "page-hero"}
      style={{ "--hero": background, "--hero-text": text } as React.CSSProperties}
    >
      {picture && <canvas ref={canvas} aria-hidden="true" />}
      <div>
        <h1>{title}</h1>
        {lede && <p className="lede">{lede}</p>}
        {children}
      </div>
    </section>
  );
}
