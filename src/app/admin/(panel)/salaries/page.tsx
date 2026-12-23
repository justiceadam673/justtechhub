import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { addMonths, formatDate, formatMonth, today } from "@/lib/dates";
import { formatMoney, moneyInput } from "@/lib/money";
import { getSalaries } from "@/lib/staff-data";
import { isLeader } from "@/lib/teams";
import { paySalary, setSalary, undoSalary } from "../../money-actions";

export const metadata: Metadata = { title: "Salaries" };

export default async function SalariesPage({ searchParams }: PageProps<"/admin/salaries">) {
  const user = await requireUser("money");
  const { month: asked } = await searchParams;
  const current = today().slice(0, 7);
  const month = typeof asked === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(asked) && asked < current ? asked : current;
  const [people, { currency }] = await Promise.all([getSalaries(month), getSettings()]);
  const sum = (list: (number | null)[]) => list.reduce<number>((a, b) => a + (b ?? 0), 0);
  const paid = sum(people.map((p) => p.paid_minor));
  const left = sum(people.filter((p) => p.active && !p.paid_minor).map((p) => p.salary_minor));
  return (
    <>
      <PageTitle title="Salaries" sub="Monthly pay. Only Finance and Leadership can open this page.">
        <Link className="button quiet" href={`/admin/salaries?month=${addMonths(month, -1)}`}>
          Month before
        </Link>
        {month < current && (
          <Link className="button quiet" href={`/admin/salaries?month=${addMonths(month, 1)}`}>
            Month after
          </Link>
        )}
      </PageTitle>
      <h2>
        {formatMonth(month)}: {formatMoney(paid, currency)} paid, {formatMoney(left, currency)} to pay
      </h2>
      <div className="sheet">
        <table>
          <thead>
            <tr>
              <th>Person</th>
              <th>Monthly salary ({currency})</th>
              <th>{formatMonth(month)}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link href={`/admin/people/${p.id}`}>{p.name}</Link>
                  <small>{p.job_title}</small>
                </td>
                <td>
                  {p.active && (p.id !== user.id || isLeader(user)) ? (
                    <ActionForm action={setSalary.bind(null, p.id)} submit="Save" className="inline-form" buttonClass="button quiet">
                      <input name="salary_minor" inputMode="decimal" aria-label={`Monthly salary of ${p.name}`} defaultValue={moneyInput(p.salary_minor)} placeholder="Not set" />
                    </ActionForm>
                  ) : p.salary_minor ? (
                    formatMoney(p.salary_minor, currency)
                  ) : (
                    "Not set"
                  )}
                </td>
                <td>
                  {p.paid_minor ? (
                    <>
                      <span className="tag tag-paid">Paid {formatMoney(p.paid_minor, currency)}</span>
                      <small>{formatDate(p.paid_on!)}</small>
                    </>
                  ) : (
                    <span className="tag">{p.salary_minor ? "Not paid yet" : "No salary set"}</span>
                  )}
                </td>
                <td>
                  {p.paid_minor ? (
                    <ActionForm
                      action={undoSalary.bind(null, p.id, month)}
                      submit="Undo"
                      buttonClass="link-danger"
                      confirm={`Undo the ${formatMonth(month)} payment to ${p.name}?`}
                    />
                  ) : (
                    p.active && p.salary_minor && <ActionForm action={paySalary.bind(null, p.id, month)} submit="Mark as paid" buttonClass="button quiet" />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
