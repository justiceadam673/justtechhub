"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { apply } from "@/app/(site)/apply/actions";
import { formatMoney, inDollars } from "@/lib/money";
import { PLAN_IDS, PLANS, splitPrice } from "@/lib/plans";
import type { PriceItem } from "@/lib/price-list";
import {
  type Answers,
  BUYERS,
  CARE,
  CHANNELS,
  COSTS,
  DRAFT_KEY,
  EMPTY_ANSWERS,
  type Feature,
  FEATURES,
  FEELS,
  HELPERS,
  INCOME,
  LOOK_FEATURES,
  NEEDS,
  REASONS,
  STORE_FEATURES,
  TEAM_FEATURES,
  VISITOR_FEATURES,
} from "@/lib/project-form";
import { buildQuote, DISCOUNT_FROM_MINOR, featurePrice, pickPackage, type Quote, UPFRONT_PERCENT } from "@/lib/quote";
import type { Package, Settings } from "@/lib/types";
import { Trap } from "./sections";

/** One block for each 100,000 of the price. */
const BLOCK_MINOR = 10_000_000;
const MOST_BLOCKS = 140;

const TITLES = [
  "What shall we build?",
  "Who are you?",
  "Who buys from you?",
  "How does the money move?",
  "What should visitors be able to do?",
  "What should it do for your team?",
  "What do you have already?",
  "When, and how will you pay?",
  "How do we reach you?",
];
const LAST = TITLES.length - 1;
const PAYING = 7;

interface Draft {
  step: number;
  answers: Answers;
}

function readDraft(): string | null {
  try {
    return localStorage.getItem(DRAFT_KEY);
  } catch {
    return null; // storage is blocked in this browser
  }
}

function saveDraft(draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    // The form still works, it just can't be picked up later.
  }
}

function parseDraft(saved: string | null): Draft | null {
  try {
    const draft = JSON.parse(saved ?? "null") as Draft | null;
    if (!draft?.answers) return null;
    return { step: Math.min(LAST, Math.max(0, Math.trunc(draft.step) || 0)), answers: { ...EMPTY_ANSWERS, ...draft.answers } };
  } catch {
    return null;
  }
}

/** Counts up or down to a number, so the price moves instead of jumping. */
function useCounted(goal: number) {
  const [shown, setShown] = useState(goal);
  const from = useRef(goal);
  useEffect(() => {
    const start = from.current;
    if (start === goal) return;
    const began = performance.now();
    const length = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 500;
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, Math.max(0, now - began) / length);
      const next = t === 1 ? goal : Math.round((start + (goal - start) * (1 - (1 - t) ** 3)) / 100_000) * 100_000;
      from.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [goal]);
  return shown;
}

const toggle = <T extends string>(list: T[], id: T) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

function Chips<T extends string>({
  label,
  options,
  chosen,
  onChange,
}: {
  label: string;
  options: readonly T[] | Record<T, string>;
  chosen: T[];
  onChange: (next: T[]) => void;
}) {
  const list = Array.isArray(options) ? (options as T[]).map((o) => [o, o] as const) : (Object.entries(options) as [T, string][]);
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="chips">
        {list.map(([id, name]) => (
          <label key={id}>
            <input type="checkbox" checked={chosen.includes(id)} onChange={() => onChange(toggle(chosen, id))} />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ProjectForm({
  packages,
  prices,
  settings,
  chosen,
  today,
}: {
  packages: Package[];
  prices: PriceItem[];
  settings: Pick<Settings, "currency" | "usd_rate">;
  chosen: number | null;
  today: string;
}) {
  const [result, send, sending] = useActionState(apply, null);
  const [step, setStep] = useState(0);
  const [a, setAnswers] = useState<Answers>({ ...EMPTY_ANSWERS, package: chosen });
  const [touched, setTouched] = useState(false);
  const [person, setPerson] = useState({ name: "", email: "", phone: "" });
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const saved = parseDraft(useSyncExternalStore(() => () => {}, readDraft, () => null));

  const quote = buildQuote(a, packages, prices);
  const { item: base } = pickPackage(a, packages);
  const total = useCounted(quote.total_minor);
  const money = (minor: number) => formatMoney(minor, settings.currency);
  const canAsk = quote.total_minor > DISCOUNT_FROM_MINOR;

  const set = (patch: Partial<Answers>) => {
    const answers = { ...a, ...patch };
    setTouched(true);
    setAnswers(answers);
    saveDraft({ step, answers });
  };
  const go = (to: number, answers = a) => {
    setTouched(true);
    setStep(to);
    saveDraft({ step: to, answers });
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      form.current?.scrollIntoView({ block: "start" });
    });
  };

  const featureCards = (features: Feature[], label: string) => (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className="feature-cards">
        {features.map((f) => {
          const on = a.features.includes(f.id);
          const price = featurePrice(f, a, prices, base?.code ?? null);
          const rivals = f.pick ? FEATURES.filter((x) => x.pick === f.pick && x !== f).map((x) => x.id) : [];
          return (
            <div key={f.id} data-on={on || undefined}>
              <label>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => set({ features: toggle(a.features, f.id).filter((id) => on || !rivals.includes(id)) })}
                />
                <strong>{f.label}</strong>
                <span>{price ? `+ ${money(price)}` : "Included"}</span>
              </label>
              {on && f.count && (
                <label className="count">
                  {f.count.label}
                  <select value={a.counts[f.id] ?? 1} onChange={(e) => set({ counts: { ...a.counts, [f.id]: Number(e.target.value) } })}>
                    {Array.from({ length: f.count.max }, (_, i) => (
                      <option key={i}>{i + 1}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );

  const steps = [
    <fieldset key="build">
      <legend className="sr-only">What we build</legend>
      <div className="build-cards">
        {packages.map((p) => (
          <label key={p.id}>
            <input type="radio" name="package" checked={a.package === p.id} onChange={() => set({ package: p.id })} />
            <strong>{p.name}</strong>
            <span>{p.tagline}</span>
            <b>{p.price_minor == null ? "Price on request" : `${p.price_from ? "From " : ""}${money(p.price_minor)}`}</b>
          </label>
        ))}
        <label>
          <input type="radio" name="package" checked={a.package === null} onChange={() => set({ package: null })} />
          <strong>Not sure, pick for me</strong>
          <span>Answer the questions and we suggest what fits.</span>
        </label>
      </div>
    </fieldset>,
    <div key="you" className="asks">
      <label>
        What is your business or project called?
        <input value={a.business} onChange={(e) => set({ business: e.target.value })} required maxLength={160} autoComplete="organization" />
      </label>
      <label>
        <span>
          What do you do, in one sentence? <small>optional</small>
        </span>
        <input value={a.offer} onChange={(e) => set({ offer: e.target.value })} maxLength={200} placeholder="We bake birthday cakes and deliver them in Lagos" />
      </label>
      <Chips label="Why do people choose you?" options={REASONS} chosen={a.reasons} onChange={(reasons) => set({ reasons })} />
    </div>,
    <div key="customers" className="asks">
      <Chips label="Your customers are" options={BUYERS} chosen={a.buyers} onChange={(buyers) => set({ buyers })} />
      <label>
        <span>
          Somebody else? <small>optional</small>
        </span>
        <input value={a.buyers_other} onChange={(e) => set({ buyers_other: e.target.value })} maxLength={120} />
      </label>
      <Chips label="How do they find you today?" options={CHANNELS} chosen={a.channels} onChange={(channels) => set({ channels })} />
    </div>,
    <div key="money" className="asks">
      <Chips label="You earn from" options={INCOME} chosen={a.income} onChange={(income) => set({ income })} />
      <Chips label="Most of your money goes on" options={COSTS} chosen={a.costs} onChange={(costs) => set({ costs })} />
      <Chips label="You depend on" options={HELPERS} chosen={a.helpers} onChange={(helpers) => set({ helpers })} />
    </div>,
    <div key="visitors" className="asks">
      {featureCards(VISITOR_FEATURES, "What visitors can do")}
      {base?.code === "P5" && (
        <>
          <h3>For your store</h3>
          {featureCards(STORE_FEATURES, "For your store")}
        </>
      )}
    </div>,
    <div key="team" className="asks">
      {featureCards(TEAM_FEATURES, "What it does for your team")}
      <h3>And how it looks</h3>
      {featureCards(LOOK_FEATURES, "How it looks")}
    </div>,
    <div key="have" className="asks">
      <div className="needs-list">
        {NEEDS.map((n) => {
          const price = n.codes.reduce(
            (sum, code) => sum + (prices.find((p) => p.code === code)?.price_minor ?? 0) * (code === "C1" ? a.word_pages : 1),
            0,
          );
          const choices = n.id === "move" ? { have: "No, start fresh", make: "Yes, move it" } : { have: "We have it", make: "Make it" };
          return (
            <fieldset key={n.id}>
              <legend>{n.name}</legend>
              <div className="chips">
                {(["have", "make"] as const).map((state) => (
                  <label key={state}>
                    <input
                      type="radio"
                      name={n.id}
                      checked={a.needs[n.id] === state}
                      onChange={() => set({ needs: { ...a.needs, [n.id]: state } })}
                    />
                    {choices[state]}
                    {state === "make" && <span>+ {money(price)}</span>}
                  </label>
                ))}
              </div>
              {n.id === "words" && a.needs.words === "make" && (
                <label className="count">
                  How many pages?
                  <select value={a.word_pages} onChange={(e) => set({ word_pages: Number(e.target.value) })}>
                    {Array.from({ length: 20 }, (_, i) => (
                      <option key={i}>{i + 1}</option>
                    ))}
                  </select>
                </label>
              )}
            </fieldset>
          );
        })}
      </div>
      <Chips label="It should feel" options={FEELS} chosen={a.feels} onChange={(feels) => set({ feels })} />
      <label>
        <span>
          A website you like <small>optional</small>
        </span>
        <input value={a.like} onChange={(e) => set({ like: e.target.value })} maxLength={300} />
      </label>
    </div>,
    <div key="paying" className="asks">
      <fieldset>
        <legend>How would you like to pay?</legend>
        <div className="pay-cards">
          {PLAN_IDS.map((id) => {
            const amounts = splitPrice(buildQuote({ ...a, plan: id }, packages, prices).total_minor, id);
            return (
              <label key={id}>
                <input type="radio" name="plan" checked={a.plan === id} onChange={() => set({ plan: id })} />
                <strong>
                  {PLANS[id].name}
                  {id === "full" && `, ${UPFRONT_PERCENT}% off`}
                </strong>
                <span className="split-bar" aria-hidden="true">
                  {PLANS[id].parts.map((part, i) => (
                    <i key={part.label} data-part={i} style={{ flexGrow: part.percent }} />
                  ))}
                </span>
                {PLANS[id].parts.map((part, i) => (
                  <span key={part.label}>
                    <b>{money(amounts[i])}</b> {part.label}
                  </span>
                ))}
              </label>
            );
          })}
        </div>
      </fieldset>
      {canAsk && (
        <div className="discount">
          <label className="tick">
            <input type="checkbox" checked={a.discount} onChange={(e) => set({ discount: e.target.checked })} />
            <span>
              <strong>Ask for a discount</strong> Your project is above {money(DISCOUNT_FROM_MINOR)}, so you can.
            </span>
          </label>
          {a.discount && (
            <>
              <label>
                What price could you pay? ({settings.currency})
                <input inputMode="decimal" value={a.discount_price} onChange={(e) => set({ discount_price: e.target.value })} required maxLength={20} />
              </label>
              <label>
                <span>
                  Why should we say yes? <small>optional</small>
                </span>
                <textarea rows={3} value={a.discount_reason} onChange={(e) => set({ discount_reason: e.target.value })} maxLength={600} />
              </label>
            </>
          )}
        </div>
      )}
      <label>
        <span>
          Is there a date it must be ready by? <small>optional</small>
        </span>
        <input type="date" min={today} value={a.wanted_by} onChange={(e) => set({ wanted_by: e.target.value })} />
      </label>
      <label className="tick">
        <input type="checkbox" checked={a.rush} onChange={(e) => set({ rush: e.target.checked })} />
        <span>I need it in less than half the usual time (adds 30%)</span>
      </label>
      <fieldset>
        <legend>Who looks after it once it’s live?</legend>
        <div className="chips">
          <label>
            <input type="radio" name="care" checked={!a.care} onChange={() => set({ care: "" })} />
            We will
          </label>
          {CARE.map((code) => {
            const plan = prices.find((p) => p.code === code);
            return (
              plan && (
                <label key={code}>
                  <input type="radio" name="care" checked={a.care === code} onChange={() => set({ care: code })} />
                  {plan.name}
                  <span>{money(plan.price_minor)} a month</span>
                </label>
              )
            );
          })}
        </div>
      </fieldset>
    </div>,
    <div key="contact" className="asks">
      <label>
        Your full name
        <input name="name" value={person.name} onChange={(e) => setPerson({ ...person, name: e.target.value })} autoComplete="name" required maxLength={120} />
      </label>
      <label>
        Phone or WhatsApp
        <input
          name="phone"
          type="tel"
          value={person.phone}
          onChange={(e) => setPerson({ ...person, phone: e.target.value })}
          autoComplete="tel"
          required={!person.email}
          maxLength={40}
        />
      </label>
      <label>
        Email
        <input
          name="email"
          type="email"
          value={person.email}
          onChange={(e) => setPerson({ ...person, email: e.target.value })}
          autoComplete="email"
          required={!person.phone}
          maxLength={200}
        />
      </label>
      <label>
        <span>
          A year from now, what would make you glad you did this? <small>optional</small>
        </span>
        <textarea rows={3} value={a.goal} onChange={(e) => set({ goal: e.target.value })} maxLength={1000} />
      </label>
      <label>
        <span>
          And what would make you unhappy with it? <small>optional</small>
        </span>
        <textarea rows={2} value={a.avoid} onChange={(e) => set({ avoid: e.target.value })} maxLength={600} />
      </label>
      <p className="fine">
        This is free and you don’t owe anything by sending it. <Link href="/privacy">Privacy</Link>
      </p>
    </div>,
  ];

  return (
    <div className="project">
      <form
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          if (step < LAST) return go(step + 1);
          const data = new FormData();
          data.set("answers", JSON.stringify(a));
          data.set("website", String(new FormData(e.currentTarget).get("website") ?? ""));
          for (const [key, value] of Object.entries(person)) data.set(key, value);
          startTransition(() => send(data));
        }}
      >
        <div className="project-progress">
          <p>
            {step + 1} of {TITLES.length}
          </p>
          <div aria-hidden="true">
            {TITLES.map((t, i) => (
              <i key={t} data-done={i <= step || undefined} />
            ))}
          </div>
        </div>
        {saved && !touched && (
          <div className="resume">
            <p>You started this before{saved.answers.business && ` for ${saved.answers.business}`}.</p>
            <button
              type="button"
              className="button"
              onClick={() => {
                setAnswers(saved.answers);
                go(saved.step, saved.answers);
              }}
            >
              Carry on
            </button>
            <button
              type="button"
              className="plain"
              onClick={() => {
                saveDraft(null);
                setTouched(true);
              }}
            >
              Start again
            </button>
          </div>
        )}
        <div className="project-step" key={step}>
          <h2 ref={heading} tabIndex={-1}>
            {TITLES[step]}
          </h2>
          {steps[step]}
        </div>
        <Trap />
        {result?.error && !sending && (
          <p role="alert" className="form-error">
            {result.error}
          </p>
        )}
        <div className="project-nav">
          <p className="nav-total" aria-hidden="true">
            {quote.from && <small>From</small>} {money(total)}
          </p>
          {step > 0 && (
            <button type="button" className="plain" onClick={() => go(step - 1)}>
              Back
            </button>
          )}
          <button className="button" disabled={sending}>
            {step < LAST ? "Next" : sending ? "Sending…" : "See my plan"}
          </button>
        </div>
      </form>
      <Estimate quote={quote} total={total} settings={settings} onDiscount={canAsk && step < PAYING ? () => go(PAYING) : undefined} />
    </div>
  );
}

/** The price so far, as a wall of blocks that grows with every choice. */
function Estimate({
  quote,
  total,
  settings,
  onDiscount,
}: {
  quote: Quote;
  total: number;
  settings: Pick<Settings, "currency" | "usd_rate">;
  onDiscount?: () => void;
}) {
  const money = (minor: number) => formatMoney(minor, settings.currency);
  const colours: number[] = [];
  let sum = 0;
  quote.lines.forEach((line, i) => {
    sum += line.amount_minor;
    while (colours.length < Math.min(MOST_BLOCKS, Math.round(sum / BLOCK_MINOR))) colours.push(i % 3);
  });
  const dollars = inDollars(quote.total_minor, settings);
  return (
    <aside className="estimate" aria-label="Your estimate">
      <div className="wall" aria-hidden="true">
        {colours.map((c, i) => (
          <i key={i} data-colour={c} style={{ animationDelay: `${(i % 14) * 18}ms` }} />
        ))}
      </div>
      <p className="estimate-total">
        {quote.from && <small>From</small>}
        <strong aria-hidden="true">{money(total)}</strong>
        <span className="sr-only" role="status">
          Estimate {money(quote.total_minor)}
        </span>
        {dollars && <small>About {dollars}</small>}
      </p>
      {onDiscount && (
        <p>
          <button type="button" className="plain" onClick={onDiscount}>
            Ask for a discount
          </button>
        </p>
      )}
      <ul>
        {quote.lines.map((l, i) => (
          <li key={l.code}>
            <span>
              {l.name}
              {l.quantity > 1 && ` × ${l.quantity}`}
              {i === 0 && quote.guessed && <small>Our guess for now</small>}
            </span>
            <span>{l.amount_minor ? money(l.amount_minor) : "Included"}</span>
          </li>
        ))}
        {quote.rush_minor > 0 && (
          <li>
            <span>Half the usual time</span>
            <span>{money(quote.rush_minor)}</span>
          </li>
        )}
        {quote.upfront_minor > 0 && (
          <li>
            <span>5% off for paying all at once</span>
            <span>−{money(quote.upfront_minor)}</span>
          </li>
        )}
      </ul>
      <p className="fine">An estimate, without VAT. We agree the final price with you.</p>
    </aside>
  );
}
