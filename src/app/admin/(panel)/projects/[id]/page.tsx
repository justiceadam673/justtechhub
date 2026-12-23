import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle, PaidBar, ProjectFields, StateTag } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getClient, getInstallments, getPackages, getProject, getProjectPayments, getSettings } from "@/lib/data";
import { formatDate, today } from "@/lib/dates";
import { formatMoney, moneyInput } from "@/lib/money";
import { installmentState } from "@/lib/plans";
import { METHODS, PROJECT_STATUS_LABEL, type ProjectStatus } from "@/lib/types";
import { recordPayment, removePayment, setDueDate, setProjectStatus, updateProject } from "../../../actions";

export const metadata: Metadata = { title: "Project" };

/** The moves offered from each status. The first is the main one. */
const MOVES: Record<ProjectStatus, [status: ProjectStatus, label: string][]> = {
  awaiting_payment: [
    ["in_progress", "Start work"],
    ["cancelled", "Cancel project"],
  ],
  in_progress: [
    ["completed", "Mark as done"],
    ["cancelled", "Cancel project"],
  ],
  completed: [["in_progress", "Reopen"]],
  cancelled: [["awaiting_payment", "Reopen"]],
};

export default async function ProjectPage({ params }: PageProps<"/admin/projects/[id]">) {
  await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const project = await getProject(id);
  if (!project) notFound();
  const [client, installments, payments, packages, { currency }] = await Promise.all([
    getClient(project.client_id),
    getInstallments(id),
    getProjectPayments(id),
    getPackages(),
    getSettings(),
  ]);
  const now = today();
  const paid = installments.reduce((a, i) => a + i.paid_minor, 0);
  const first = installments[0];
  const blocked = project.status === "awaiting_payment" && first.paid_minor < first.amount_minor;

  return (
    <>
      <PageTitle title={project.title} sub={<Link href={`/admin/clients/${client!.id}`}>{client!.business || client!.name}</Link>}>
        <span className={`tag tag-${project.status}`}>{PROJECT_STATUS_LABEL[project.status]}</span>
        {MOVES[project.status].map(([status, label], i) =>
          status === "in_progress" && blocked ? null : (
            <ActionForm
              key={status}
              action={setProjectStatus.bind(null, id, status)}
              submit={label}
              buttonClass={i === 0 ? "button" : "link-danger"}
              confirm={status === "cancelled" ? "Cancel this project? You can reopen it later." : undefined}
            />
          ),
        )}
      </PageTitle>

      {blocked && (
        <p className="notice">
          Work starts when the first payment is in. {formatMoney(first.amount_minor - first.paid_minor, currency)} to go.
        </p>
      )}

      <section className="card">
        <PaidBar paid={paid} total={project.price_minor} currency={currency} />
        <ol className="installments">
          {installments.map((part) => {
            const left = part.amount_minor - part.paid_minor;
            const state = installmentState(part.amount_minor, part.paid_minor, part.due_date, now);
            return (
              <li key={part.id}>
                <div className="installment-head">
                  <strong>{part.percent}%</strong>
                  <div>
                    <b>{formatMoney(part.amount_minor, currency)}</b>
                    <span>{part.label}</span>
                  </div>
                  <div>
                    <StateTag state={state} />
                    {state !== "paid" && part.due_date && <span>Due {formatDate(part.due_date)}</span>}
                    {state !== "paid" && part.paid_minor > 0 && <span>{formatMoney(left, currency)} left</span>}
                  </div>
                </div>

                {payments
                  .filter((p) => p.installment_id === part.id)
                  .map((p) => (
                    <div className="payment" key={p.id}>
                      <span>
                        {formatMoney(p.amount_minor, currency)} on {formatDate(p.paid_on)}, {p.method.toLowerCase()}
                        {p.reference && ` (${p.reference})`}
                      </span>
                      <ActionForm
                        action={removePayment.bind(null, p.id)}
                        submit="Remove"
                        pendingLabel="Removing…"
                        buttonClass="link-danger"
                        confirm={`Remove this ${formatMoney(p.amount_minor, currency)} payment?`}
                      />
                    </div>
                  ))}

                {state !== "paid" && project.status !== "cancelled" && (
                  <details>
                    <summary>Record a payment or set the due date</summary>
                    {/* The key brings in the new amount left after each payment. */}
                    <ActionForm key={left} action={recordPayment.bind(null, part.id)} submit="Record payment">
                      <div className="fields four">
                        <Field label={`Amount (${currency})`}>
                          <input name="amount_minor" inputMode="decimal" defaultValue={moneyInput(left)} required />
                        </Field>
                        <Field label="Paid on">
                          <input name="paid_on" type="date" defaultValue={now} max={now} required />
                        </Field>
                        <Field label="How">
                          <select name="method">
                            {METHODS.map((m) => (
                              <option key={m}>{m}</option>
                            ))}
                          </select>
                        </Field>
                        <Field label="Reference">
                          <input name="reference" maxLength={200} />
                        </Field>
                      </div>
                    </ActionForm>
                    <ActionForm action={setDueDate.bind(null, part.id)} submit="Set due date" buttonClass="button quiet">
                      <Field label="Due date">
                        <input name="due_date" type="date" defaultValue={part.due_date ?? ""} />
                      </Field>
                    </ActionForm>
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <h2>Details</h2>
      <ActionForm action={updateProject.bind(null, id)} submit="Save" className="card">
        <div className="fields">
          <ProjectFields project={project} packages={packages} currency={currency} />
        </div>
      </ActionForm>
    </>
  );
}
