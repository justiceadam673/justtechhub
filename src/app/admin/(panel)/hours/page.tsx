import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { ProjectSelect } from "@/components/admin/staff-ui";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { addDays, formatDate, formatHours, today, weekStart } from "@/lib/dates";
import { getHours, getVisibleProjects } from "@/lib/staff-data";
import { can } from "@/lib/teams";
import { deleteHours, logHours } from "../../work-actions";

export const metadata: Metadata = { title: "Hours" };

export default async function HoursPage({ searchParams }: PageProps<"/admin/hours">) {
  const user = await requireUser();
  const { week } = await searchParams;
  const now = today();
  const thisWeek = weekStart(now);
  const asked = typeof week === "string" && /^20\d\d-\d\d-\d\d$/.test(week) && !Number.isNaN(Date.parse(week)) ? weekStart(week) : thisWeek;
  const start = asked > thisWeek ? thisWeek : asked;
  const end = addDays(start, 6);
  const seesEveryone = can(user, "delivery");
  const [entries, projects] = await Promise.all([getHours(start, end, seesEveryone ? undefined : user.id), getVisibleProjects(user)]);
  const mine = entries.filter((e) => e.user_id === user.id);
  const total = (list: { minutes: number }[]) => formatHours(list.reduce((a, e) => a + e.minutes, 0));
  const byPerson = Map.groupBy(entries, (e) => e.person);
  const byProject = Map.groupBy(entries, (e) => e.project_title ?? "Not on a project");
  return (
    <>
      <PageTitle title="Hours" sub={`${formatDate(start)} to ${formatDate(end)}`}>
        <Link className="button quiet" href={`/admin/hours?week=${addDays(start, -7)}`}>
          Week before
        </Link>
        {start < thisWeek && (
          <Link className="button quiet" href={`/admin/hours?week=${addDays(start, 7)}`}>
            Week after
          </Link>
        )}
      </PageTitle>
      <ActionForm action={logHours} submit="Add hours" resetOnSuccess className="card">
        <div className="fields four">
          <Field label="Hours" hint="2, 1.5 or 1:30">
            <input name="hours" required maxLength={5} />
          </Field>
          <Field label="Day">
            <input name="worked_on" type="date" defaultValue={now} max={now} required />
          </Field>
          <Field label="Project">
            <ProjectSelect projects={projects.filter((p) => p.status !== "cancelled")} />
          </Field>
          <Field label="What you did">
            <input name="note" maxLength={500} />
          </Field>
        </div>
      </ActionForm>
      <h2>Your week: {total(mine)}</h2>
      {mine.length ? (
        <div className="sheet">
          <table>
            <thead>
              <tr>
                <th>Day</th>
                <th>Project</th>
                <th>What you did</th>
                <th className="number">Hours</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {mine.map((e) => (
                <tr key={e.id}>
                  <td>{formatDate(e.worked_on)}</td>
                  <td>{e.project_title ?? "Not on a project"}</td>
                  <td>{e.note}</td>
                  <td className="number">{formatHours(e.minutes)}</td>
                  <td>
                    <ActionForm action={deleteHours.bind(null, e.id)} submit="Remove" pendingLabel="Removing…" buttonClass="link-danger" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">You haven’t added any hours for this week.</p>
      )}
      {seesEveryone && entries.length > 0 && (
        <div className="split">
          {[
            ["Everyone’s week", byPerson] as const,
            ["Where the time went", byProject] as const,
          ].map(([title, groups]) => (
            <section key={title}>
              <h2>{title}</h2>
              <ul className="rows">
                {[...groups].map(([name, list]) => (
                  <li key={name}>
                    <strong>{name}</strong>
                    <span className="count">{total(list)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
