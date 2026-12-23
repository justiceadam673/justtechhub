import type { Metadata } from "next";
import Link from "next/link";
import { ProjectTable } from "@/components/admin/ProjectTable";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getProjects, getSettings } from "@/lib/data";

import { getVisibleProjects } from "@/lib/staff-data";
import { can } from "@/lib/teams";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const user = await requireUser();
  const prices = can(user, "prices");
  const [projects, { currency }] = await Promise.all([prices ? getProjects() : getVisibleProjects(user), getSettings()]);
  return (
    <>
      <PageTitle title="Projects">
        {prices && (
          <Link className="button" href="/admin/projects/new">
            New project
          </Link>
        )}
      </PageTitle>
      {projects.length ? (
        <ProjectTable projects={projects} currency={prices ? currency : undefined} />
      ) : (
        <p className="empty">
          {prices ? "No projects yet. Win a lead or add a client to start one." : "You aren’t on any projects yet. They show here once you are."}
        </p>
      )}
    </>
  );
}
