import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { TaskFields } from "@/components/admin/staff-ui";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getPeople, getTicket, getVisibleProjects } from "@/lib/staff-data";
import { TEAM_IDS } from "@/lib/teams";
import { createTask } from "../../../work-actions";

export const metadata: Metadata = { title: "Add a task" };

export default async function NewTaskPage({ searchParams }: PageProps<"/admin/tasks/new">) {
  const user = await requireUser();
  const query = await searchParams;
  const ticketId = Number(query.ticket);
  const [people, projects, ticket] = await Promise.all([
    getPeople(),
    getVisibleProjects(user),
    Number.isInteger(ticketId) ? getTicket(user, ticketId) : undefined,
  ]);
  const task = ticket
    ? { title: ticket.subject, details: ticket.details, priority: ticket.priority, project_id: ticket.project_id, team: "engineering" as const, kind: "bug" as const }
    : { team: TEAM_IDS.find((t) => t === query.team) ?? user.teams[0], project_id: Number(query.project) || null };
  return (
    <>
      <PageTitle title="Add a task" sub={ticket && `For the support request “${ticket.subject}”.`} />
      <ActionForm action={createTask.bind(null, ticket?.id ?? null)} submit="Add task" className="card">
        <TaskFields task={task} people={people} projects={projects} />
      </ActionForm>
    </>
  );
}
