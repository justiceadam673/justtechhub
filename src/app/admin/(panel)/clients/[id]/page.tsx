import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { ProjectTable } from "@/components/admin/ProjectTable";
import { ClientFields, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getClient, getProjects, getSettings } from "@/lib/data";
import { can } from "@/lib/teams";
import { updateClient } from "../../../actions";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params }: PageProps<"/admin/clients/[id]">) {
  const prices = can(await requireUser("clients"), "prices");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [client, projects, { currency }] = await Promise.all([getClient(id), getProjects(id), getSettings()]);
  if (!client) notFound();
  return (
    <>
      <PageTitle title={client.name} sub={client.business}>
        {prices && (
          <Link className="button" href={`/admin/projects/new?client=${id}`}>
            New project
          </Link>
        )}
      </PageTitle>
      {projects.length ? (
        <ProjectTable projects={projects} currency={prices ? currency : undefined} />
      ) : (
        <p className="empty">No projects yet for {client.name}.</p>
      )}
      <h2>Details</h2>
      <ActionForm action={updateClient.bind(null, id)} submit="Save" className="card">
        <ClientFields client={client} />
      </ActionForm>
    </>
  );
}
