import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { TicketFields } from "@/components/admin/staff-ui";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getClients } from "@/lib/data";
import { getPeople, getVisibleProjects } from "@/lib/staff-data";
import { createTicket } from "../../../work-actions";

export const metadata: Metadata = { title: "Add a support request" };

export default async function NewTicketPage() {
  const user = await requireUser("support");
  const [people, projects, clients] = await Promise.all([getPeople(), getVisibleProjects(user), getClients()]);
  return (
    <>
      <PageTitle title="Add a support request" />
      <ActionForm action={createTicket} submit="Add request" className="card">
        <TicketFields people={people} projects={projects} clients={clients.map(({ id, name, business }) => ({ id, name, business }))} />
      </ActionForm>
    </>
  );
}
