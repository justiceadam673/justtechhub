import type { Metadata } from "next";
import Link from "next/link";
import { TaskBoard } from "@/components/admin/staff-ui";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/dates";
import { getTasks } from "@/lib/staff-data";
import { can, TEAM_IDS, TEAMS } from "@/lib/teams";

export const metadata: Metadata = { title: "Tasks" };

export default async function TasksPage({ searchParams }: PageProps<"/admin/tasks">) {
  const user = await requireUser();
  const { show } = await searchParams;
  const teams = can(user, "delivery") ? TEAM_IDS : user.teams;
  const team = teams.find((t) => t === show);
  const everything = show === "all";
  const tasks = await getTasks(user, team ? { team } : everything ? {} : { assignee: user.id });
  const tabs = [["", "Yours"], ...teams.map((t) => [t, TEAMS[t].name]), ["all", "Everything you can see"]];
  const current = team ?? (everything ? "all" : "");
  return (
    <>
      <PageTitle title="Tasks" sub="Move a task along as you work on it. Finished tasks stay here for 30 days.">
        <Link className="button" href={team ? `/admin/tasks/new?team=${team}` : "/admin/tasks/new"}>
          Add a task
        </Link>
      </PageTitle>
      <nav className="tabs" aria-label="Whose tasks">
        {tabs.map(([id, label]) => (
          <Link key={id} href={id ? `/admin/tasks?show=${id}` : "/admin/tasks"} aria-current={current === id ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
      {tasks.length ? (
        <TaskBoard tasks={tasks} now={today()} />
      ) : (
        <p className="empty">{current ? "No tasks here yet." : "Nothing is assigned to you right now."}</p>
      )}
    </>
  );
}
