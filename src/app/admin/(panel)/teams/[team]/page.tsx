import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PeopleRows, TaskBoard } from "@/components/admin/staff-ui";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/dates";
import { getHandbook, getPeople, getTasks } from "@/lib/staff-data";
import { can, TEAM_IDS, TEAMS } from "@/lib/teams";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage({ params }: PageProps<"/admin/teams/[team]">) {
  const user = await requireUser();
  const slug = (await params).team;
  const id = TEAM_IDS.find((t) => t === slug);
  if (!id) notFound();
  const inside = user.teams.includes(id) || can(user, "delivery");
  const [people, tasks, pages] = await Promise.all([getPeople(), inside ? getTasks(user, { team: id }) : [], getHandbook(id)]);
  const members = people.filter((p) => p.teams.includes(id));
  return (
    <>
      <PageTitle title={TEAMS[id].name} sub={TEAMS[id].does}>
        <Link className="button" href={`/admin/tasks/new?team=${id}`}>
          Give this team a task
        </Link>
      </PageTitle>
      {inside && (tasks.length ? <TaskBoard tasks={tasks} now={today()} /> : <p className="empty">This team has no tasks.</p>)}
      <div className="split">
        <section>
          <h2>People</h2>
          {members.length ? <PeopleRows people={members} /> : <p className="empty">Nobody in this team yet.</p>}
          <p className="aside-note">What this team can open: {TEAMS[id].opens}.</p>
        </section>
        <section>
          <h2>How we work</h2>
          {pages.length ? (
            <ul className="rows">
              {pages.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/handbook/${p.id}`}>
                    <strong>{p.title}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">
              No handbook pages for this team yet. <Link href={`/admin/handbook/new?team=${id}`}>Write the first one</Link>
            </p>
          )}
        </section>
      </div>
    </>
  );
}
