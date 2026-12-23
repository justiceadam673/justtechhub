import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { DueTag, PriorityTag } from "@/components/admin/staff-ui";
import { Field, PageTitle, StateTag } from "@/components/admin/ui";
import { getAgreements } from "@/lib/agreement-data";
import { getDiscountRequests } from "@/lib/application-data";
import { requireUser } from "@/lib/auth";
import { getLeads, getOwed, getPackages, getProjects, getReceived, getSettings } from "@/lib/data";
import { addDays, formatDate, formatDateTime, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { installmentState } from "@/lib/plans";
import { getAnnouncements, getExpenses, getLeave, getPeople, getTasks, getTickets } from "@/lib/staff-data";
import { TASK_STATUSES, TICKET_STATUSES } from "@/lib/staff-types";
import { can, isLeader, mayDecide, teamNames, TEAMS } from "@/lib/teams";
import { announce, deleteAnnouncement } from "../people-actions";

export const metadata: Metadata = { title: "My day" };

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const count = (n: number, one: string, many: string) => (n === 1 ? `1 ${one}` : `${n} ${many}`);

/** The figures only Leadership sees at a glance. */
async function CompanyFigures({ now }: { now: string }) {
  const [owed, received, projects, leads, settings] = await Promise.all([getOwed(), getReceived(), getProjects(), getLeads(), getSettings()]);
  const month = received.filter((p) => p.paid_on.startsWith(now.slice(0, 7)));
  return (
    <dl className="figures">
      <div>
        <dt>Received this month</dt>
        <dd>{formatMoney(sum(month.map((p) => p.amount_minor)), settings.currency)}</dd>
      </div>
      <div>
        <dt>Still to collect</dt>
        <dd>{formatMoney(sum(owed.map((i) => i.amount_minor - i.paid_minor)), settings.currency)}</dd>
      </div>
      <div>
        <dt>Open leads</dt>
        <dd>{leads.filter((l) => l.stage !== "won" && l.stage !== "lost").length}</dd>
      </div>
      <div>
        <dt>Projects in progress</dt>
        <dd>{projects.filter((p) => p.status === "in_progress").length}</dd>
      </div>
    </dl>
  );
}

async function PeopleToContact({ now }: { now: string }) {
  const leads = await getLeads();
  const followUps = leads.filter(
    (l) => l.stage !== "won" && l.stage !== "lost" && (l.stage === "new" || (l.next_follow_up && l.next_follow_up <= now)),
  );
  return (
    <section>
      <h2>People to contact</h2>
      {followUps.length ? (
        <ul className="rows">
          {followUps.map((l) => (
            <li key={l.id}>
              <Link href={`/admin/leads/${l.id}`}>
                <strong>{l.name}</strong>
                <span>{[l.business || l.source, l.owner].filter(Boolean).join(", ")}</span>
              </Link>
              <span className={l.next_follow_up && l.next_follow_up < now ? "tag tag-overdue" : "tag tag-due"}>
                {l.next_follow_up ? formatDate(l.next_follow_up) : "New"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Nobody is waiting to hear from you.</p>
      )}
    </section>
  );
}

async function MoneyToCollect({ now }: { now: string }) {
  const [owed, { currency }] = await Promise.all([getOwed(), getSettings()]);
  const collect = owed.filter((i) => i.due_date && i.due_date <= addDays(now, 7));
  return (
    <section>
      <h2>Money to collect this week</h2>
      {collect.length ? (
        <ul className="rows">
          {collect.map((i) => (
            <li key={i.id}>
              <Link href={`/admin/projects/${i.project_id}`}>
                <strong>{formatMoney(i.amount_minor - i.paid_minor, currency)}</strong>
                <span>
                  {i.client_name}, {i.title}
                </span>
              </Link>
              <StateTag state={installmentState(i.amount_minor, i.paid_minor, i.due_date, now)} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">No payments are due in the next 7 days.</p>
      )}
    </section>
  );
}

export default async function MyDayPage() {
  const user = await requireUser();
  const now = today();
  const support = can(user, "support");
  const [tasks, tickets, news, leave, expenses, people, packages, agreements, discounts] = await Promise.all([
    getTasks(user, { assignee: user.id, open: true }),
    getTickets(user, support ? { open: true } : { assignee: user.id, open: true }),
    getAnnouncements(3),
    can(user, "people") ? getLeave({ waiting: true }) : [],
    can(user, "money") ? getExpenses({ waiting: true }) : [],
    isLeader(user) ? getPeople() : [],
    can(user, "company") ? getPackages() : [],
    can(user, "prices") ? getAgreements() : [],
    can(user, "prices") ? getDiscountRequests() : [],
  ]);
  const leaveToDecide = leave.filter((l) => mayDecide(user, "people", l.user_id)).length;
  const expensesToDecide = expenses.filter((e) => mayDecide(user, "money", e.user_id)).length;
  // Support sees requests it holds and ones nobody has picked up yet.
  const requests = tickets.filter((t) => t.assignee_id === user.id || (support && !t.assignee_id));
  const placeholders = packages.filter((p) => p.is_placeholder).length;
  const signed = agreements.filter((a) => a.status === "signed").length;
  const named = user.name !== user.email;

  return (
    <>
      <PageTitle
        title={named ? `Hello, ${user.name.split(" ")[0]}` : "My day"}
        sub={[formatDate(now), user.job_title, teamNames(user.teams)].filter(Boolean).join(", ")}
      >
        <Link className="button" href="/admin/tasks/new">
          Add a task
        </Link>
      </PageTitle>

      {!named && (
        <p className="notice calm">
          Your colleagues see your email address instead of a name. <Link href="/admin/account">Add your name</Link>
        </p>
      )}
      {isLeader(user) && people.length === 1 && (
        <p className="notice calm">
          You’re the only person here. <Link href="/admin/people/new">Add your first employee</Link>
        </p>
      )}
      {discounts.map((d) => (
        <p className="notice" key={d.lead_id}>
          {d.name} asked for a discount. <Link href={`/admin/leads/${d.lead_id}`}>Read the request</Link>
        </p>
      ))}
      {placeholders > 0 && (
        <p className="notice">
          {count(placeholders, "package on your website is still a placeholder.", "packages on your website are still placeholders.")}{" "}
          <Link href="/admin/packages">Enter your real packages and prices</Link>
        </p>
      )}
      {signed > 0 && (
        <p className="notice calm">
          <Link href="/admin/agreements">{count(signed, "signed agreement is", "signed agreements are")} waiting for you to accept</Link>
        </p>
      )}
      {leaveToDecide > 0 && (
        <p className="notice calm">
          <Link href="/admin/leave">{count(leaveToDecide, "time off request is", "time off requests are")} waiting for your answer</Link>
        </p>
      )}
      {expensesToDecide > 0 && (
        <p className="notice calm">
          <Link href="/admin/expenses">{count(expensesToDecide, "expense is", "expenses are")} waiting for your answer</Link>
        </p>
      )}

      {isLeader(user) && <CompanyFigures now={now} />}

      <div className="split">
        <section>
          <h2>Your tasks</h2>
          {tasks.length ? (
            <ul className="rows">
              {tasks.map((t) => (
                <li key={t.id}>
                  <Link href={`/admin/tasks/${t.id}`}>
                    <strong>{t.title}</strong>
                    <span>{[t.project_title ?? TEAMS[t.team].name, TASK_STATUSES[t.status].toLowerCase()].join(", ")}</span>
                  </Link>
                  <div className="tags">
                    <PriorityTag priority={t.priority} />
                    <DueTag date={t.due_date} now={now} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">
              Nothing is assigned to you. <Link href={`/admin/tasks?show=${user.teams[0]}`}>See what your team is doing</Link>
            </p>
          )}
        </section>
        {(support || requests.length > 0) && (
          <section>
            <h2>Clients who need help</h2>
            {requests.length ? (
              <ul className="rows">
                {requests.map((t) => (
                  <li key={t.id}>
                    <Link href={`/admin/support/${t.id}`}>
                      <strong>{t.subject}</strong>
                      <span>{[t.client_name, t.assignee_id ? TICKET_STATUSES[t.status].toLowerCase() : "nobody has it yet"].filter(Boolean).join(", ")}</span>
                    </Link>
                    <PriorityTag priority={t.priority} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">No client is waiting for you.</p>
            )}
          </section>
        )}
        {can(user, "leads") && <PeopleToContact now={now} />}
        {can(user, "money") && <MoneyToCollect now={now} />}
      </div>

      {(news.length > 0 || can(user, "company", "people")) && <h2>Company news</h2>}
      {news.map((n) => (
        <article className="card news" key={n.id}>
          <h3>{n.title}</h3>
          {n.body && <p>{n.body}</p>}
          <small>
            {n.author}, {formatDateTime(n.created_at)}
          </small>
          {(isLeader(user) || (can(user, "people") && n.author_id === user.id)) && (
            <ActionForm action={deleteAnnouncement.bind(null, n.id)} submit="Remove" pendingLabel="Removing…" buttonClass="link-danger" confirm="Remove this for everyone?" />
          )}
        </article>
      ))}
      {can(user, "company", "people") && (
        <details className="card package-edit">
          <summary>
            <strong>Tell everyone something</strong>
          </summary>
          <ActionForm action={announce} submit="Share with everyone" resetOnSuccess>
            <div className="fields">
              <Field label="Headline" wide>
                <input name="title" required maxLength={200} />
              </Field>
              <Field label="More" wide>
                <textarea name="body" rows={3} maxLength={4000} />
              </Field>
            </div>
          </ActionForm>
        </details>
      )}
    </>
  );
}
