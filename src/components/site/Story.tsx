"use client";

import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { PLANS, PLAN_IDS, type PlanId } from "@/lib/plans";
import type { BlockScene } from "./block-scene";

/** Background and text colour of each scene. The page and the header follow whichever scene is in view. */
const THEMES = [
  { bg: "#2A1BF0", fg: "#FFFFFF", dot: "#FF5A1F" },
  { bg: "#0D0B2B", fg: "#FFFFFF", dot: "#FF5A1F" },
  { bg: "#FF5A1F", fg: "#0D0B2B", dot: "#0D0B2B" },
  { bg: "#DDE2FF", fg: "#0D0B2B", dot: "#FF5A1F" },
  { bg: "#2A1BF0", fg: "#FFFFFF", dot: "#FF5A1F" },
];

const PROBLEMS = [
  {
    problem: "People can’t find you.",
    answer: "So we build the place they land: a website that says what you do, shows your work and takes the enquiry while you sleep.",
  },
  {
    problem: "Your orders live in a chat.",
    answer: "So we build the app: customers order in a few taps, and nothing gets lost between messages.",
  },
  {
    problem: "You can’t see your own money.",
    answer: "So we build the system behind the business: sales, stock and staff on one screen that is always up to date.",
  },
];

export function Story() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<BlockScene | null>(null);
  const [plan, setPlan] = useState<PlanId>("70_30");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = root.current!;
    const panels = [...el.querySelectorAll<HTMLElement>(".panel")];
    const page = document.documentElement;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false;
    let theme = -1;

    const position = () => {
      const middle = innerHeight / 2;
      const centres = panels.map((p) => {
        const r = p.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      let i = centres.findIndex((c) => c > middle);
      if (i === -1) return panels.length - 1;
      if (i === 0) return 0;
      i -= 1;
      return i + (middle - centres[i]) / (centres[i + 1] - centres[i]);
    };

    const update = () => {
      const at = position();
      const past = el.getBoundingClientRect().bottom < 80;
      const next = past ? THEMES.length : Math.round(at);
      if (next !== theme) {
        theme = next;
        const t = THEMES[theme] ?? { bg: "#FFFFFF", fg: "#0D0B2B", dot: "#FF5A1F" };
        if (THEMES[theme]) el.style.setProperty("--bg", t.bg);
        page.style.setProperty("--head-bg", past ? "#FFFFFF" : "transparent");
        page.style.setProperty("--head", t.fg);
        page.style.setProperty("--head-dot", t.dot);
        page.style.setProperty("--head-on", t.fg === "#FFFFFF" ? "#0D0B2B" : "#FFFFFF");
      }
      panels.forEach((p, i) => {
        const away = Math.abs(at - i);
        p.style.setProperty("--show", String(Math.min(1, Math.max(0, 1 - (away - 0.22) / 0.2))));
      });
      scene.current?.setScene(at);
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      scene.current?.setPointer((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    };
    const leave = () => scene.current?.clearPointer();

    let onScreen = true;
    const run = () => (onScreen && !document.hidden ? scene.current?.start() : scene.current?.stop());
    const watcher = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      run();
    });
    watcher.observe(el);

    el.classList.add("live");
    update();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", run);

    import("./block-scene")
      .then(({ BlockScene }) => {
        if (cancelled) return;
        scene.current = new BlockScene(canvas.current!, still);
        setReady(true);
        update();
        run();
      })
      .catch(() => {
        // No WebGL on this device: the flat logo stays in place of the 3D scene.
      });

    return () => {
      cancelled = true;
      watcher.disconnect();
      removeEventListener("scroll", update);
      removeEventListener("resize", update);
      removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", run);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  const choose = (id: PlanId) => {
    setPlan(id);
    scene.current?.setPlan(PLAN_IDS.indexOf(id));
  };

  return (
    <div className="story" ref={root}>
      <div className="stage-track" aria-hidden="true">
        <div className="stage">
          <canvas ref={canvas} />
          {!ready && <Logo markOnly className="stage-fallback" />}
        </div>
      </div>

      <section className="panel" style={{ "--panel-bg": THEMES[0].bg, color: THEMES[0].fg } as React.CSSProperties}>
        <div className="panel-text">
          <h1 className="headline" aria-label="Bring the problem. Leave with the product.">
            {["Bring the", "problem.", "Leave with", "the product."].map((line, i) => (
              <span key={line} aria-hidden="true" style={{ animationDelay: `${0.15 + i * 0.12}s` }}>
                {line}
              </span>
            ))}
          </h1>
          <p className="lede">
            Justtechhub finds the problem that is costing you, then designs and builds the software that ends it.
          </p>
          <a className="button" href="#start">
            Tell us your problem
          </a>
        </div>
      </section>

      {PROBLEMS.map((p, i) => (
        <section
          key={p.problem}
          className="panel"
          style={{ "--panel-bg": THEMES[i + 1].bg, color: THEMES[i + 1].fg } as React.CSSProperties}
        >
          <div className="panel-text">
            <h2>{p.problem}</h2>
            <p className="lede">{p.answer}</p>
          </div>
        </section>
      ))}

      <section
        id="payment"
        className="panel"
        style={{ "--panel-bg": THEMES[4].bg, color: THEMES[4].fg } as React.CSSProperties}
      >
        <div className="panel-text">
          <h2>Pay in parts, as you choose.</h2>
          <div className="plan-switch" role="group" aria-label="Payment plan">
            {PLAN_IDS.map((id) => (
              <button key={id} type="button" aria-pressed={plan === id} onClick={() => choose(id)}>
                {PLANS[id].name}
              </button>
            ))}
          </div>
          <ol className="plan-parts" aria-live="polite">
            {PLANS[plan].parts.map((part) => (
              <li key={part.label}>
                <strong>{part.percent}%</strong> {part.label}
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
