import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getAllOpenings } from "@/lib/staff-data";
import { OPENING_STATUSES } from "@/lib/staff-types";
import { TEAMS } from "@/lib/teams";

export const metadata: Metadata = { title: "Hiring" };

export default async function HiringPage() {
  await requireUser("people");
  const openings = await getAllOpenings();
  return (
    <>
      <PageTitle title="Hiring" sub="The jobs you want to fill, and the people who could fill them.">
        <Link className="button" href="/admin/hiring/new">
          Add a job
        </Link>
      </PageTitle>
      {openings.length ? (
        <div className="sheet">
          <table>
            <thead>
              <tr>
                <th>Job</th>
                <th>Status</th>
                <th>People to decide on</th>
                <th>Everyone who applied</th>
              </tr>
            </thead>
            <tbody>
              {openings.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/admin/hiring/${o.id}`}>{o.title}</Link>
                    <small>{[TEAMS[o.team].name, o.kind, o.location].filter(Boolean).join(", ")}</small>
                  </td>
                  <td>
                    <span className={`tag tag-${o.status === "open" ? "paid" : "upcoming"}`}>{OPENING_STATUSES[o.status]}</span>
                  </td>
                  <td>{o.waiting}</td>
                  <td>{o.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">No jobs yet. Add one when you’re ready to grow the team.</p>
      )}
    </>
  );
}
