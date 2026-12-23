"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { PAGES, SERVICES } from "@/lib/offer";

const page = (href: string) => PAGES.find((p) => p.href === href)!;
const MENUS = [
  { name: "What we do", pages: ["/services", "/industries", "/how-we-work"].map(page), services: true },
  { name: "Company", pages: ["/about", "/careers", "/insights", "/faq"].map(page), services: false },
];

export function SiteHeader() {
  const [open, setOpen] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);
  const close = () => setOpen(null);
  const toggle = (name: string) => setOpen(open === name ? null : name);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      root.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();
      setOpen(null);
    };
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(null);
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.documentElement.classList.toggle("menu-lock", open === "all");
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.documentElement.classList.remove("menu-lock");
    };
  }, [open]);

  return (
    <header className={open === "all" ? "site-head menu-open" : "site-head"} ref={root}>
      <Link href="/" aria-label="Justtechhub home" onClick={close}>
        <Logo />
      </Link>

      <nav aria-label="Main" className="head-links">
        {MENUS.map((menu) => (
          <div key={menu.name}>
            <button type="button" aria-expanded={open === menu.name} onClick={() => toggle(menu.name)}>
              {menu.name}
              <svg viewBox="0 0 12 8" aria-hidden="true">
                <path d="M1 1.5l5 5 5-5" />
              </svg>
            </button>
            {open === menu.name && (
              <div className="head-panel">
                <ul>
                  {menu.pages.map((p) => (
                    <li key={p.href}>
                      <Link href={p.href} onClick={close}>
                        <strong>{p.name}</strong>
                        <span>{p.about}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {menu.services && (
                  <ul className="head-services">
                    {SERVICES.map((s) => (
                      <li key={s.id}>
                        <Link href={`/services#${s.id}`} onClick={close}>
                          {s.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ))}
        <Link href="/work" onClick={close}>
          Portfolio
        </Link>
        <Link href="/pricing" onClick={close}>
          Pricing
        </Link>
      </nav>

      <div className="head-end">
        <Link href="/search" aria-label="Search" className="head-search" onClick={close}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M15.5 15.5L21 21" />
          </svg>
        </Link>
        <Link className="head-cta" href="/contact" onClick={close}>
          Start a project
        </Link>
        <button type="button" className="head-menu" aria-expanded={open === "all"} onClick={() => toggle("all")}>
          {open === "all" ? "Close" : "Menu"}
        </button>
      </div>

      {open === "all" && (
        <nav aria-label="All pages" className="menu-all">
          <ul>
            {["/services", "/industries", "/how-we-work", "/pricing", "/work", "/about", "/insights", "/faq", "/careers", "/contact"].map(
              (href, i) => (
                <li key={href} style={{ animationDelay: `${i * 0.03}s` }}>
                  <Link href={href} onClick={close}>
                    {page(href).name}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
