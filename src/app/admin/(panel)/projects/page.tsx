import type { Metadata } from "next";
import Link from "next/link";
import { ProjectTable } from "@/components/admin/ProjectTable";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getProjects, getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage() {
  await requireUser();
  const [projects, { currency }] = await Promise.all([getProjects(), getSettings()]);
  return (
    <>
      <PageTitle title="Projects">
        <Link className="button" href="/admin/projects/new">
          New project
        </Link>
      </PageTitle>
      {projects.length ? (
        <ProjectTable projects={projects} currency={currency} />
      ) : (
        <p className="empty">No projects yet. Win a lead or add a client to start one.</p>
      )}
    </>
  );
}
