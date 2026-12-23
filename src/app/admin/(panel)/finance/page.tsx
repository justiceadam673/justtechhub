import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getOwed, getSettings } from "@/lib/data";
import { addMonths, formatMonth, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { getExpenses, getMonthlyMoney, getSpendingByCategory } from "@/lib/staff-data";

export const metadata: Metadata = { title: "Money in and out" };

const MONTHS = 12;

export default async function FinancePage() {
  await requireUser("money");
  const from = addMonths(today().slice(0, 7), 1 - MONTHS);
  const [months, categories, owed, expenses, { currency }] = await Promise.all([
    getMonthlyMoney(from),
    getSpendingByCategory(from),
    getOwed(),
    getExpenses(),
    getSettings(),
  ]);
  const money = (n: number) => formatMoney(n, currency);
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const received = sum(months.map((m) => m.received));
  const spent = sum(months.map((m) => m.expenses + m.salaries));
  const toPay = expenses.filter((e) => e.status === "approved");
  return (
    <>
      <PageTitle title="Money in and out" sub="The last 12 months, counted on the day the money moved.">
        <Link className="button quiet" href="/admin/expenses">
          Expenses
        </Link>
        <Link className="button quiet" href="/admin/salaries">
          Salaries
        </Link>
      </PageTitle>
      <dl className="figures">
        <div>
          <dt>Received</dt>
          <dd>{money(received)}</dd>
        </div>
        <div>
          <dt>Spent</dt>
          <dd>{money(spent)}</dd>
        </div>
        <div>
          <dt>Left over</dt>
          <dd>{money(received - spent)}</dd>
        </div>
        <div>
          <dt>Clients still owe</dt>
          <dd>{money(sum(owed.map((i) => i.amount_minor - i.paid_minor)))}</dd>
        </div>
      </dl>
      {toPay.length > 0 && (
        <p className="notice calm lower">
          {money(sum(toPay.map((e) => e.amount_minor)))} in approved expenses still has to be paid. <Link href="/admin/expenses">See them</Link>
        </p>
      )}
      <h2>Month by month</h2>
      {months.length ? (
        <div className="sheet">
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th className="number">Received</th>
                <th className="number">Expenses</th>
                <th className="number">Salaries</th>
                <th className="number">Left over</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month}>
                  <td>{formatMonth(m.month)}</td>
                  <td className="number">{money(m.received)}</td>
                  <td className="number">{money(m.expenses)}</td>
                  <td className="number">{money(m.salaries)}</td>
                  <td className="number">
                    <strong>{money(m.received - m.expenses - m.salaries)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">Nothing yet. Client payments, paid expenses and paid salaries add up here.</p>
      )}
      {categories.length > 0 && (
        <>
          <h2>What expenses went on</h2>
          <ul className="rows">
            {categories.map((c) => (
              <li key={c.category}>
                <span>{c.category}</span>
                <span className="count">{money(c.total)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
