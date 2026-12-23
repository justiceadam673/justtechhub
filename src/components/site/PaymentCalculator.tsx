"use client";

import { useState } from "react";
import { formatMoney, parseMoney } from "@/lib/money";
import { SPLIT_IDS, PLANS, type PlanId, splitPrice } from "@/lib/plans";

/** 100 blocks, one for each percent of a price. They change colour as the plan changes. */
export function PaymentCalculator({ currency }: { currency: string }) {
  const [plan, setPlan] = useState<PlanId>("70_30");
  const [typed, setTyped] = useState("1,000,000");
  const price = parseMoney(typed);
  const amounts = price ? splitPrice(price, plan) : null;
  const parts = PLANS[plan].parts;
  const partOf = (block: number) => {
    let end = 0;
    return parts.findIndex((p) => block < (end += p.percent));
  };

  return (
    <section className="calculator" id="calculator">
      <div>
        <h2>See each payment before you agree</h2>
        <p className="lede">Type any amount. This is a calculator, not a quote.</p>
        <div className="calculator-inputs">
          <label>
            Project price ({currency})
            <input inputMode="decimal" value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={18} />
          </label>
          <div className="plan-switch" role="group" aria-label="Payment plan">
            {SPLIT_IDS.map((id) => (
              <button key={id} type="button" aria-pressed={plan === id} onClick={() => setPlan(id)}>
                {PLANS[id].name}
              </button>
            ))}
          </div>
        </div>
        <ol aria-live="polite">
          {parts.map((part, i) => (
            <li key={part.label} data-part={i}>
              <strong>{amounts ? formatMoney(amounts[i], currency) : `${part.percent}%`}</strong>
              <span>{part.label}</span>
            </li>
          ))}
        </ol>
        {!amounts && <p className="form-error">Enter an amount such as 1,000,000.</p>}
      </div>
      <div className="hundred" aria-hidden="true">
        {Array.from({ length: 100 }, (_, i) => (
          <i key={i} data-part={partOf(i)} style={{ transitionDelay: `${((i % 10) + Math.floor(i / 10)) * 18}ms` }} />
        ))}
      </div>
    </section>
  );
}
