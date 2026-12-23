import Link from "next/link";
import { PageTitle, StateTag } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getLeads, getOwed, getPackages, getProjects, getReceived, getSettings } from "@/lib/data";
import { addDays, formatDate, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { installmentState } from "@/lib/plans";

export default async function TodayPage() {
  await requireUser();
  const [leads, owed, received, projects, packages, settings] = await Promise.all([
    getLeads(),
    getOwed(),
    getReceived(),
    getProjects(),
    getPackages(),
    getSettings(),
  ]);
  const now = today();
  const money = (n: number) => formatMoney(n, settings.currency);
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

  const open = leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
  const followUps = open.filter((l) => l.stage === "new" || (l.next_follow_up && l.next_follow_up <= now));
  const collect = owed.filter((i) => i.due_date && i.due_date <= addDays(now, 7));
  const month = received.filter((p) => p.paid_on.startsWith(now.slice(0, 7)));
  const active = projects.filter((p) => p.status === "in_progress");
  const placeholders = packages.filter((p) => p.is_placeholder).length;

  return (
    <>
      <PageTitle title="Today" sub={formatDate(now)}>
        <Link className="button" href="/admin/leads/new">
          Add a lead
        </Link>
      </PageTitle>

      {placeholders > 0 && (
        <p className="notice">
          {placeholders === 1 ? "1 package on your website is still a placeholder." : `${placeholders} packages on your website are still placeholders.`}{" "}
          <Link href="/admin/packages">Enter your real packages and prices</Link>
        </p>
      )}

      <dl className="figures">
        <div>
          <dt>Received this month</dt>
          <dd>{money(sum(month.map((p) => p.amount_minor)))}</dd>
        </div>
        <div>
          <dt>Still to collect</dt>
          <dd>{money(sum(owed.map((i) => i.amount_minor - i.paid_minor)))}</dd>
        </div>
        <div>
          <dt>Open leads</dt>
          <dd>{open.length}</dd>
        </div>
        <div>
          <dt>Projects in progress</dt>
          <dd>{active.length}</dd>
        </div>
      </dl>

      <div className="split">
        <section>
          <h2>People to contact</h2>
          {followUps.length ? (
            <ul className="rows">
              {followUps.map((l) => (
                <li key={l.id}>
                  <Link href={`/admin/leads/${l.id}`}>
                    <strong>{l.name}</strong>
                    <span>{l.business || l.source}</span>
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
        <section>
          <h2>Money to collect this week</h2>
          {collect.length ? (
            <ul className="rows">
              {collect.map((i) => (
                <li key={i.id}>
                  <Link href={`/admin/projects/${i.project_id}`}>
                    <strong>{money(i.amount_minor - i.paid_minor)}</strong>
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
      </div>
    </>
  );
}
