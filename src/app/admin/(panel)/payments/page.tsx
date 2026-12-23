import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle, StateTag } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getOwed, getReceived, getSettings } from "@/lib/data";
import { formatDate, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { getOnlinePayments, settleUnfinished } from "@/lib/paystack";
import { installmentState } from "@/lib/plans";

export const metadata: Metadata = { title: "Payments" };

export default async function PaymentsPage() {
  await requireUser("money");
  await settleUnfinished();
  const [owed, received, { currency }, extras] = await Promise.all([getOwed(), getReceived(), getSettings(), getOnlinePayments()]);
  const now = today();
  const total = (list: number[]) => formatMoney(list.reduce((a, b) => a + b, 0), currency);
  return (
    <>
      <PageTitle title="Payments" sub="To record a payment, open its project. Online payments record themselves." />
      {extras.map((o) => (
        <p className="notice" key={o.id}>
          {formatMoney(o.amount_minor, o.currency)} arrived online but matches nothing that is owed.{" "}
          <Link href={`/admin/projects/${o.project_id}`}>Open {o.title}</Link>
        </p>
      ))}
      <h2>To collect: {total(owed.map((i) => i.amount_minor - i.paid_minor))}</h2>
      {owed.length ? (
        <div className="sheet">
          <table>
            <thead>
              <tr>
                <th>Project</th>
                <th>Payment</th>
                <th>Due</th>
                <th>Status</th>
                <th className="number">Left to pay</th>
                <th>Invoice</th>
              </tr>
            </thead>
            <tbody>
              {owed.map((i) => (
                <tr key={i.id}>
                  <td>
                    <Link href={`/admin/projects/${i.project_id}`}>{i.title}</Link>
                    <small>{i.client_name}</small>
                  </td>
                  <td>
                    {i.percent}%<small>{i.label}</small>
                  </td>
                  <td>{i.due_date ? formatDate(i.due_date) : "Not set"}</td>
                  <td>
                    <StateTag state={installmentState(i.amount_minor, i.paid_minor, i.due_date, now)} />
                  </td>
                  <td className="number">{formatMoney(i.amount_minor - i.paid_minor, currency)}</td>
                  <td>
                    <Link href={`/admin/invoices/${i.id}`}>Open</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">Nobody owes you anything right now.</p>
      )}

      <h2>Received: {total(received.map((p) => p.amount_minor))}</h2>
      {received.length ? (
        <div className="sheet">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Project</th>
                <th>Payment</th>
                <th>How</th>
                <th className="number">Amount</th>
              </tr>
            </thead>
            <tbody>
              {received.map((p) => (
                <tr key={p.id}>
                  <td>{formatDate(p.paid_on)}</td>
                  <td>
                    <Link href={`/admin/projects/${p.project_id}`}>{p.title}</Link>
                    <small>{p.client_name}</small>
                  </td>
                  <td>{p.label}</td>
                  <td>
                    {p.method}
                    <small>{p.reference}</small>
                  </td>
                  <td className="number">{formatMoney(p.amount_minor, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">No payments recorded yet.</p>
      )}
    </>
  );
}
