import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { AutoSelect } from "@/components/admin/AutoSelect";
import { DueTag, Notes, PriorityTag, TaskFields } from "@/components/admin/staff-ui";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/dates";
import { getPeople, getTask, getTaskComments, getTicket, getVisibleProjects } from "@/lib/staff-data";
import { TASK_KINDS, TASK_STATUSES } from "@/lib/staff-types";
import { can, TEAMS } from "@/lib/teams";
import { commentOnTask, deleteTask, setTaskStatus, updateTask } from "../../../work-actions";

export const metadata: Metadata = { title: "Task" };

export default async function TaskPage({ params }: PageProps<"/admin/tasks/[id]">) {
  const user = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const task = await getTask(user, id);
  if (!task) notFound();
  const [comments, people, projects, ticket] = await Promise.all([
    getTaskComments(id),
    getPeople(),
    getVisibleProjects(user),
    task.ticket_id ? getTicket(user, task.ticket_id) : undefined,
  ]);
  const now = today();
  const project = projects.find((p) => p.id === task.project_id);
  return (
    <>
      <PageTitle
        title={task.title}
        sub={
          <>
            {TASK_KINDS[task.kind]} for {TEAMS[task.team].name}
            {project && (
              <>
                {" on "}
                <Link href={`/admin/projects/${project.id}`}>{project.title}</Link>
              </>
            )}
          </>
        }
      >
        {task.status !== "done" && (
          <>
            <PriorityTag priority={task.priority} />
            <DueTag date={task.due_date} now={now} />
          </>
        )}
        <AutoSelect action={setTaskStatus.bind(null, id)} value={task.status} options={TASK_STATUSES} label="Status" />
      </PageTitle>

      <div className="split wide-left">
        <section>
          {task.details && <p className="card written">{task.details}</p>}
          {ticket && (
            <p className="notice calm">
              A client reported this. <Link href={`/admin/support/${ticket.id}`}>Open the support request</Link>
            </p>
          )}
          <h2>{task.assignee ? `${task.assignee} is on this` : "Nobody is on this yet"}</h2>
          <details className="card">
            <summary>Change this task</summary>
            <ActionForm action={updateTask.bind(null, id)} submit="Save">
              <TaskFields task={task} people={people} projects={projects} />
            </ActionForm>
          </details>
          {(task.creator_id === user.id || can(user, "delivery")) && (
            <ActionForm
              action={deleteTask.bind(null, id)}
              submit="Delete this task"
              pendingLabel="Deleting…"
              buttonClass="link-danger"
              confirm="Delete this task and its comments? This can’t be undone."
            />
          )}
        </section>
        <section>
          <h2>Comments</h2>
          <ActionForm action={commentOnTask.bind(null, id)} submit="Add comment" resetOnSuccess className="card">
            <Field label="Your comment">
              <textarea name="body" rows={3} required maxLength={4000} />
            </Field>
          </ActionForm>
          <Notes notes={[...comments, { id: 0, author: task.creator, body: "Added this task.", created_at: task.created_at }]} />
        </section>
      </div>
    </>
  );
}
