import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle, PaidBar, PersonSelect, ProjectFields, StateTag } from "@/components/admin/ui";
import { TaskBoard } from "@/components/admin/staff-ui";
import { requireUser } from "@/lib/auth";
import { getClient, getInstallments, getPackages, getProject, getProjectPayments, getSettings } from "@/lib/data";
import { addDays, formatDate, formatDateTime, formatHours, today } from "@/lib/dates";
import { formatMoney, moneyInput } from "@/lib/money";
import { whatsappNumber } from "@/lib/outreach";
import { getOnlinePayments, payMode, payPath, settleUnfinished } from "@/lib/paystack";
import { installmentState } from "@/lib/plans";
import { SITE_URL } from "@/lib/site-url";
import { canSeeProject, getMembers, getPeople, getTasks, getTickets } from "@/lib/staff-data";
import { TICKET_STATUSES } from "@/lib/staff-types";
import { can } from "@/lib/teams";
import { METHODS, PROJECT_STATUS_LABEL, type ProjectStatus } from "@/lib/types";
import { checkOnlinePayment, recordPayment, removePayment, setDueDate, setProjectStatus, sortExtraPayment, updateProject } from "../../../actions";
import { addMember, removeMember } from "../../../work-actions";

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
  const user = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const project = (await canSeeProject(user, id)) && (await getProject(id));
  if (!project) notFound();
  await settleUnfinished(id);
  const [client, installments, payments, packages, { currency }, members, tasks, tickets, people, online] = await Promise.all([
    getClient(project.client_id),
    getInstallments(id),
    getProjectPayments(id),
    getPackages(),
    getSettings(),
    getMembers(id),
    getTasks(user, { project: id }),
    getTickets(user, { project: id, open: true }),
    getPeople(),
    can(user, "prices") ? getOnlinePayments(id) : [],
  ]);
  const prices = can(user, "prices");
  const money = can(user, "money");
  const delivery = can(user, "delivery");
  const links = [
    ["Code", project.repo_url],
    ["Preview", project.preview_url],
    ["Live", project.live_url],
  ].filter(([, url]) => url);
  const others = people.filter((p) => !members.some((m) => m.id === p.id));
  const now = today();
  const payLink = SITE_URL + payPath(project.pay_token);
  const payMessage = `Hello ${client!.name.split(" ")[0]}, here is your payment page for ${project.title}: ${payLink}`;
  const whatsapp = whatsappNumber(client!.phone);
  const extras = online.filter((o) => o.status === "extra" && !o.test);
  // Unfinished tries matter for a few days, in case one was paid and the news never arrived.
  const recent = online.filter((o) => o.test || ((o.status === "pending" || o.status === "failed") && today(o.created_at) >= addDays(now, -7))).slice(0, 5);
  const paid = installments.reduce((a, i) => a + i.paid_minor, 0);
  const first = installments[0];
  const blocked = project.status === "awaiting_payment" && first.paid_minor < first.amount_minor;

  return (
    <>
      <PageTitle title={project.title} sub={can(user, "clients") ? <Link href={`/admin/clients/${client!.id}`}>{client!.business || client!.name}</Link> : client!.business || client!.name}>
        {can(user, "marketing") && project.status !== "cancelled" && (
          <Link className="button quiet" href={`/admin/portfolio/new?project=${id}`}>
            Portfolio
          </Link>
        )}
        <span className={`tag tag-${project.status}`}>{PROJECT_STATUS_LABEL[project.status]}</span>
        {(delivery ? MOVES[project.status] : []).map(([status, label], i) =>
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
          Work starts when the first payment is in.{prices && ` ${formatMoney(first.amount_minor - first.paid_minor, currency)} to go.`}
        </p>
      )}

      <div className="split wide-left">
        <section>
          <h2>What we’re building</h2>
          <p className={project.summary ? "card written" : "empty"}>{project.summary || "Nobody has written this down yet."}</p>
          <dl className="facts">
            <div>
              <dt>Deadline</dt>
              <dd>{project.deadline ? formatDate(project.deadline) : "None"}</dd>
            </div>
            {links.map(([label, url]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  <a href={url} target="_blank" rel="noreferrer">
                    {new URL(url).hostname}
                  </a>
                </dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h2>People on it</h2>
          {members.length > 0 && (
            <ul className="rows">
              {members.map((m) => (
                <li key={m.id}>
                  <Link href={`/admin/people/${m.id}`}>
                    <strong>{m.name}</strong>
                    <span>{[m.job_title, `${formatHours(m.minutes)} logged`].filter(Boolean).join(", ")}</span>
                  </Link>
                  {delivery && (
                    <ActionForm action={removeMember.bind(null, id, m.id)} submit="Remove" pendingLabel="Removing…" buttonClass="link-danger" />
                  )}
                </li>
              ))}
            </ul>
          )}
          {delivery && others.length > 0 ? (
            <ActionForm key={members.length} action={addMember.bind(null, id)} submit="Add" className="add-member" buttonClass="button quiet">
              <PersonSelect name="user_id" people={others} empty="Choose someone" />
            </ActionForm>
          ) : (
            !members.length && <p className="empty">Nobody yet.</p>
          )}
        </section>
      </div>

      <div className="section-head">
        <h2>Tasks</h2>
        <Link className="button" href={`/admin/tasks/new?project=${id}`}>
          Add a task
        </Link>
      </div>
      {tasks.length ? <TaskBoard tasks={tasks} now={now} /> : <p className="empty">No tasks yet. Break the work into pieces and give each one to someone.</p>}

      {tickets.length > 0 && (
        <>
          <h2>Open support requests</h2>
          <ul className="rows">
            {tickets.map((t) => (
              <li key={t.id}>
                <Link href={`/admin/support/${t.id}`}>
                  <strong>{t.subject}</strong>
                  <span>{t.assignee ?? "Nobody yet"}</span>
                </Link>
                <span className={`tag tag-${t.status}`}>{TICKET_STATUSES[t.status]}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {prices && (
        <>
          <h2>Payments</h2>
          {extras.map((o) => (
            <div className="notice" key={o.id}>
              <p>
                {formatMoney(o.amount_minor, o.currency)} arrived online from {o.email} on {formatDateTime(o.created_at)}, but it doesn’t match a payment that is
                still owed. Refund it in Paystack, or record it below if it belongs here. Reference {o.reference}.
              </p>
              {money && <ActionForm action={sortExtraPayment.bind(null, o.id)} submit="I’ve dealt with it" buttonClass="button quiet" />}
            </div>
          ))}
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
                        <Link href={`/admin/invoices/${part.id}`}>{state === "paid" ? "Receipt" : "Invoice"}</Link>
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
                          {money && (
                            <ActionForm
                              action={removePayment.bind(null, p.id)}
                              submit="Remove"
                              pendingLabel="Removing…"
                              buttonClass="link-danger"
                              confirm={`Remove this ${formatMoney(p.amount_minor, currency)} payment?`}
                            />
                          )}
                        </div>
                      ))}

                    {money && state !== "paid" && project.status !== "cancelled" && (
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
          {project.status !== "cancelled" && (
            <section className="card agreement-next pay-link">
              <h3>The client’s payment page</h3>
              <p>
                {payMode() === "live"
                  ? "They see each payment here and can pay online or by transfer."
                  : payMode() === "test"
                    ? "They see each payment and your bank details. Paying online is in test mode, so only staff who handle money can try it there."
                    : "They see each payment and your bank details. Paying online is off."}
              </p>
              <input readOnly value={payLink} aria-label="Payment page for the client" />
              <div>
                <a className="button" href={payLink} target="_blank" rel="noreferrer">
                  Open the page
                </a>
                {whatsapp && (
                  <a className="button quiet" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(payMessage)}`} target="_blank" rel="noreferrer">
                    Send on WhatsApp
                  </a>
                )}
              </div>
              {recent.length > 0 && (
                <ul className="pay-tries">
                  {recent.map((o) => (
                    <li key={o.id}>
                      <span>
                        {o.test && "Test: "}
                        {formatMoney(o.amount_minor, o.currency)} on {formatDateTime(o.created_at)},{" "}
                        {o.status === "pending" ? "not finished" : o.status === "failed" ? "failed" : o.test ? "worked, not counted" : "received"}
                      </span>
                      {money && (o.status === "pending" || o.status === "failed") && (
                        <ActionForm action={checkOnlinePayment.bind(null, o.id)} submit="Check with Paystack" pendingLabel="Checking…" buttonClass="button quiet" />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <h2>Details</h2>
          <ActionForm action={updateProject.bind(null, id)} submit="Save" className="card">
            <div className="fields">
              <ProjectFields project={project} packages={packages} currency={currency} />
            </div>
          </ActionForm>
        </>
      )}
    </>
  );
}
