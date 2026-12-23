import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getPeople, getTeamLoad } from "@/lib/staff-data";
import { TEAM_IDS, TEAMS } from "@/lib/teams";

export const metadata: Metadata = { title: "Teams" };

export default async function TeamsPage() {
  await requireUser();
  const [people, load] = await Promise.all([getPeople(), getTeamLoad()]);
  return (
    <>
      <PageTitle title="Teams" sub="Who does what in the company, and how much each team has on." />
      <ul className="team-grid">
        {TEAM_IDS.map((id) => {
          const members = people.filter((p) => p.teams.includes(id));
          const work = load.get(id);
          return (
            <li key={id}>
              <Link href={`/admin/teams/${id}`}>
                <strong>{TEAMS[id].name}</strong>
                <span>{TEAMS[id].does}</span>
              </Link>
              <p>{members.length ? members.map((m) => m.name).join(", ") : "Nobody in this team yet"}</p>
              <div className="tags">
                {work && <span className="tag">{work.open === 1 ? "1 open task" : `${work.open} open tasks`}</span>}
                {work && work.late > 0 && <span className="tag tag-overdue">{work.late} late</span>}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
