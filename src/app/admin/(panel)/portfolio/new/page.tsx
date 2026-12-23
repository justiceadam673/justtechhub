import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageTitle } from "@/components/admin/ui";
import { WorkForm } from "@/components/admin/WorkForm";
import { requireUser } from "@/lib/auth";
import { getProject } from "@/lib/data";
import { canSeeProject } from "@/lib/staff-data";
import { getAllWork } from "@/lib/work-data";

export const metadata: Metadata = { title: "Add a project to the portfolio" };

export default async function NewWorkPage({ searchParams }: PageProps<"/admin/portfolio/new">) {
  const user = await requireUser("marketing");
  const id = Number((await searchParams).project);
  const project = Number.isInteger(id) && id > 0 && (await canSeeProject(user, id)) ? await getProject(id) : undefined;
  if (project) {
    const existing = (await getAllWork()).find((w) => w.project_id === project.id);
    if (existing) redirect(`/admin/portfolio/${existing.id}`);
  }
  return (
    <>
      <PageTitle title="Add a project" sub="It gets its own page in the portfolio, and goes first in the list." />
      {project && <p className="notice">This was built for a client. Ask them before you show it, then tick “Show on the website”.</p>}
      <WorkForm from={project && { id: project.id, title: project.title, live_url: project.live_url }} />
    </>
  );
}
