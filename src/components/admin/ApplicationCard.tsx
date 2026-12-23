import Link from "next/link";
import { type Application, planPath } from "@/lib/application-data";
import { formatMoney } from "@/lib/money";
import { NEEDS } from "@/lib/project-form";

/** What a client sent with the project form, for the people who prepare the price. */
export function ApplicationCard({ application: { answers: a, quote, currency, discount_minor, token } }: { application: Application }) {
  const ready = (state: "have" | "make") =>
    NEEDS.filter((n) => a.needs[n.id] === state)
      .map((n) => n.name.toLowerCase())
      .join(", ");
  const told = [
    ["How it should feel", a.feels.join(", ").toLowerCase()],
    ["A site they like", a.like],
    ["Success looks like", a.goal],
    ["What would disappoint them", a.avoid],
    ["They have", ready("have")],
    ["They want us to make", ready("make")],
  ].filter(([, text]) => text);
  return (
    <div className="card agreement-next">
      <h2>
        Estimate: {quote.from && "from "}
        {formatMoney(quote.total_minor, currency)}
      </h2>
      {quote.guessed && <p>They asked us to choose, so {quote.package_name} is only a guess.</p>}
      {discount_minor && (
        <p className="notice">
          They could pay {formatMoney(quote.total_minor - discount_minor, currency)}, which is {Math.round((discount_minor / quote.total_minor) * 100)}% less.
          {a.discount_reason && ` “${a.discount_reason}”`} If you agree, enter the discount when you prepare the agreement.
        </p>
      )}
      {told.length > 0 && (
        <dl className="told">
          {told.map(([label, text]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      )}
      <Link className="button quiet" href={planPath(token)} target="_blank">
        Open their plan and business canvas
      </Link>
    </div>
  );
}
