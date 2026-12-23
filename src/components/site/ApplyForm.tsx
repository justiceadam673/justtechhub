"use client";

import Link from "next/link";
import { useState } from "react";
import { apply } from "@/app/(site)/apply/actions";
import { ActionForm } from "@/components/ActionForm";
import { isFixedPrice } from "@/lib/agreements";
import { formatMoney } from "@/lib/money";
import { PLAN_IDS, PLANS, splitPrice } from "@/lib/plans";
import type { Package } from "@/lib/types";
import { Reach, Trap } from "./sections";

export function ApplyForm({
  packages,
  currency,
  chosen,
  signsNow,
  today,
}: {
  packages: Package[];
  currency: string;
  chosen?: number;
  /** Whether agreements can go out yet. Until then every application waits for a reply. */
  signsNow: boolean;
  today: string;
}) {
  const [packageId, setPackageId] = useState(chosen ?? null);
  const picked = packages.find((p) => p.id === packageId);
  const fixed = picked && isFixedPrice(picked) ? picked : undefined;

  return (
    <ActionForm action={apply} submit={fixed && signsNow ? "Continue to the agreement" : "Send application"} pendingLabel="Sending…">
      <fieldset className="wide">
        <legend>What do you need?</legend>
        <div className="choices">
          {packages.map((p) => (
            <label key={p.id}>
              <input type="radio" name="package_id" value={p.id} checked={packageId === p.id} onChange={() => setPackageId(p.id)} />
              <strong>{p.name}</strong>
              <span>{p.tagline}</span>
              <b>
                {p.price_minor == null ? "Price on request" : `${p.price_from ? "From " : ""}${formatMoney(p.price_minor, currency)}`}
                {p.is_placeholder && <i className="placeholder">Placeholder</i>}
              </b>
            </label>
          ))}
          <label>
            <input type="radio" name="package_id" value="" checked={packageId === null} onChange={() => setPackageId(null)} />
            <strong>Not sure yet</strong>
            <span>Tell us the problem and we’ll suggest what to build.</span>
          </label>
        </div>
      </fieldset>

      <fieldset className="wide">
        <legend>How would you like to pay?</legend>
        <div className="choices plans">
          {PLAN_IDS.map((id, n) => {
            const amounts = fixed && splitPrice(fixed.price_minor, id);
            return (
              <label key={id}>
                <input type="radio" name="plan" value={id} defaultChecked={n === 0} />
                <span className="split-bar" aria-hidden="true">
                  {PLANS[id].parts.map((part, i) => (
                    <i key={part.label} data-part={i} style={{ flexGrow: part.percent }} />
                  ))}
                </span>
                {PLANS[id].parts.map((part, i) => (
                  <span key={part.label} className="plan-part">
                    <strong>{amounts ? formatMoney(amounts[i], currency) : `${part.percent}%`}</strong> {part.label}
                  </span>
                ))}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="wide pair">
        <legend>About the project</legend>
        <label className="wide">
          What should it do for you?
          <textarea name="problem" rows={5} required minLength={10} maxLength={4000} />
        </label>
        <label className="wide">
          When do you need it? <small>optional</small>
          <input name="wanted_by" type="date" min={today} />
        </label>
      </fieldset>

      <fieldset className="wide pair">
        <legend>About you</legend>
        <label>
          Full name
          <input name="name" autoComplete="name" required maxLength={120} />
        </label>
        <label>
          Business <small>optional</small>
          <input name="business" autoComplete="organization" maxLength={160} />
        </label>
        <Reach />
      </fieldset>
      <Trap />
      <p className="wide fine">
        {fixed && signsNow
          ? "You’ll read the full agreement next. Nothing is owed until you sign it and we accept."
          : "We agree the details and the price with you first, then send you an agreement to sign. Nothing is owed before that."}{" "}
        <Link href="/privacy">Privacy</Link>
      </p>
    </ActionForm>
  );
}
