import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { OptionSelect, ProjectSelect } from "@/components/admin/staff-ui";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { formatDate, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { getExpenses, getVisibleProjects } from "@/lib/staff-data";
import { EXPENSE_CATEGORIES, EXPENSE_STATUSES } from "@/lib/staff-types";
import { can, mayDecide } from "@/lib/teams";
import { decideExpense, payExpense, submitExpense, withdrawExpense } from "../../money-actions";

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage() {
  const user = await requireUser();
  const money = can(user, "money");
  const [expenses, projects, { currency }] = await Promise.all([
    getExpenses(money ? {} : { person: user.id }),
    getVisibleProjects(user),
    getSettings(),
  ]);
  return (
    <>
      <PageTitle title="Expenses" sub="Anything you paid for that the company should cover, and bills the company has to pay." />
      <details className="card package-edit" open={!expenses.length}>
        <summary>
          <strong>Add an expense</strong>
        </summary>
        <ActionForm action={submitExpense} submit="Send for approval" resetOnSuccess>
          <div className="fields">
            <Field label="What it was for">
              <input name="title" required maxLength={200} />
            </Field>
            <Field label={`Amount (${currency})`}>
              <input name="amount_minor" inputMode="decimal" required />
            </Field>
            <Field label="Category">
              <OptionSelect name="category" options={EXPENSE_CATEGORIES} />
            </Field>
            <Field label="Date">
              <input name="spent_on" type="date" defaultValue={today()} max={today()} required />
            </Field>
            <Field label="Project">
              <ProjectSelect projects={projects} />
            </Field>
            <Field label="Link to the receipt" hint="For example a photo in Google Drive.">
              <input name="receipt_url" type="url" placeholder="https://" maxLength={500} />
            </Field>
          </div>
        </ActionForm>
      </details>
      {expenses.length ? (
        <div className="sheet">
          <table>
            <thead>
              <tr>
                <th>Expense</th>
                {money && <th>Who</th>}
                <th>Date</th>
                <th>Status</th>
                <th className="number">Amount</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.id}>
                  <td>
                    {e.title}
                    <small>
                      {[e.category, e.project_title].filter(Boolean).join(", ")}
                      {e.receipt_url && (
                        <>
                          {". "}
                          <a href={e.receipt_url} target="_blank" rel="noreferrer">
                            Receipt
                          </a>
                        </>
                      )}
                    </small>
                  </td>
                  {money && <td>{e.person}</td>}
                  <td>{formatDate(e.spent_on)}</td>
                  <td>
                    <span className={`tag tag-${e.status}`}>{EXPENSE_STATUSES[e.status]}</span>
                  </td>
                  <td className="number">{formatMoney(e.amount_minor, currency)}</td>
                  <td>
                    <div className="row-actions">
                      {e.status === "submitted" && mayDecide(user, "money", e.user_id) && (
                        <>
                          <ActionForm action={decideExpense.bind(null, e.id, true)} submit="Approve" buttonClass="button quiet" />
                          <ActionForm action={decideExpense.bind(null, e.id, false)} submit="Decline" buttonClass="link-danger" />
                        </>
                      )}
                      {e.status === "approved" && money && (
                        <ActionForm action={payExpense.bind(null, e.id)} submit="Mark as paid" buttonClass="button quiet" />
                      )}
                      {e.status === "submitted" && e.user_id === user.id && (
                        <ActionForm action={withdrawExpense.bind(null, e.id)} submit="Take back" buttonClass="link-danger" />
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">No expenses yet.</p>
      )}
    </>
  );
}
