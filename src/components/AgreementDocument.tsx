import { Logo } from "@/components/Logo";
import { PostBody } from "@/components/site/PostBody";
import { type Agreement, PAD } from "@/lib/agreements";
import { formatMoney } from "@/lib/money";
import { PLANS, splitPrice } from "@/lib/plans";

const stamp = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Lagos" }).format(date);

/** The agreement as both sides see it, on the client's private page, in the private office and on paper. */
export function AgreementDocument({ agreement: a }: { agreement: Agreement }) {
  const amounts = splitPrice(a.price_minor, a.plan);
  const client = a.client_business || a.client_name;
  return (
    <article className="agreement">
      <header>
        <Logo />
        <p>Agreement number {a.id}</p>
      </header>
      <h1>{a.title}</h1>
      <p>
        An agreement between <strong>{a.company_name}</strong> (“we”) and <strong>{client}</strong>
        {a.client_business && `, represented by ${a.client_name}`} (“you”).
      </p>

      <h2>What we will build</h2>
      <PostBody text={a.scope} />
      {a.delivery && (
        <p>
          <strong>Delivery:</strong> {a.delivery}
        </p>
      )}

      <h2>What it costs</h2>
      <table>
        <tbody>
          {a.discount_minor > 0 && (
            <>
              <tr>
                <td>Price before discount</td>
                <td>{formatMoney(a.price_minor + a.discount_minor, a.currency)}</td>
              </tr>
              <tr>
                <td>Discount</td>
                <td>−{formatMoney(a.discount_minor, a.currency)}</td>
              </tr>
            </>
          )}
          {PLANS[a.plan].parts.map((part, i) => (
            <tr key={part.label}>
              <td>
                {part.label} <small>{part.percent}%</small>
              </td>
              <td>{formatMoney(amounts[i], a.currency)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>{a.discount_minor > 0 ? "You pay" : "Full price"}</td>
            <td>{formatMoney(a.price_minor, a.currency)}</td>
          </tr>
        </tfoot>
      </table>

      <PostBody text={a.terms} />

      <div className="agreement-signatures">
        <section>
          <h2>For {client}</h2>
          {a.signed_at ? (
            <>
              {a.signature_drawing && (
                <svg viewBox={`0 0 ${PAD.width} ${PAD.height}`} role="img" aria-label={`Signature of ${a.signature_name}`}>
                  <path d={a.signature_drawing} />
                </svg>
              )}
              <p>
                <strong>{a.signature_name}</strong>
              </p>
              <p>{a.client_address}</p>
              <p>Signed {stamp(a.signed_at)}, Lagos time</p>
            </>
          ) : (
            <p>Not signed yet</p>
          )}
        </section>
        <section>
          <h2>For {a.company_name}</h2>
          {a.accepted_at ? (
            <>
              <p>
                <strong>{a.accepted_name}</strong>
              </p>
              <p>Accepted {stamp(a.accepted_at)}, Lagos time</p>
            </>
          ) : (
            <p>Not accepted yet</p>
          )}
        </section>
      </div>
    </article>
  );
}
