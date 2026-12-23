import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { AutoSelect } from "@/components/admin/AutoSelect";
import { Notes, PriorityTag, TicketFields } from "@/components/admin/staff-ui";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getClients } from "@/lib/data";
import { getPeople, getTasks, getTicket, getTicketNotes, getVisibleProjects } from "@/lib/staff-data";
import { TASK_STATUSES, TICKET_STATUSES } from "@/lib/staff-types";
import { can } from "@/lib/teams";
import { addTicketNote, setTicketStatus, updateTicket } from "../../../work-actions";

export const metadata: Metadata = { title: "Support request" };

/** Open to the support area, and to whoever is fixing the problem. */
export default async function TicketPage({ params }: PageProps<"/admin/support/[id]">) {
  const user = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const ticket = await getTicket(user, id);
  if (!ticket) notFound();
  const [notes, tasks, people, projects, clients] = await Promise.all([
    getTicketNotes(id),
    getTasks(user, { ticket: id }),
    getPeople(),
    getVisibleProjects(user),
    getClients(),
  ]);
  const client = clients.find((c) => c.id === ticket.client_id);
  return (
    <>
      <PageTitle title={ticket.subject} sub={client && [client.business || client.name, client.phone, client.email].filter(Boolean).join(", ")}>
        <PriorityTag priority={ticket.priority} />
        <AutoSelect action={setTicketStatus.bind(null, id)} value={ticket.status} options={TICKET_STATUSES} label="Status" />
        <Link className="button" href={`/admin/tasks/new?ticket=${id}`}>
          Make a task to fix it
        </Link>
      </PageTitle>
      <div className="split wide-left">
        <section>
          {ticket.details && <p className="card written">{ticket.details}</p>}
          <h2>Tasks for this request</h2>
          {tasks.length ? (
            <ul className="rows">
              {tasks.map((t) => (
                <li key={t.id}>
                  <Link href={`/admin/tasks/${t.id}`}>
                    <strong>{t.title}</strong>
                    <span>{t.assignee ?? "Nobody yet"}</span>
                  </Link>
                  <span className={`tag tag-${t.status}`}>{TASK_STATUSES[t.status]}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">None yet.</p>
          )}
          {can(user, "support") && (
            <>
              <h2>Details</h2>
              <ActionForm action={updateTicket.bind(null, id)} submit="Save" className="card">
                <TicketFields ticket={ticket} people={people} projects={projects} clients={clients} />
              </ActionForm>
            </>
          )}
        </section>
        <section>
          <h2>Notes</h2>
          <ActionForm action={addTicketNote.bind(null, id)} submit="Add note" resetOnSuccess className="card">
            <Field label="What happened?" hint="Only staff see this.">
              <textarea name="body" rows={3} required maxLength={4000} />
            </Field>
          </ActionForm>
          <Notes notes={notes} />
        </section>
      </div>
    </>
  );
}
