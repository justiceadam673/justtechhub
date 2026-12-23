import type { Metadata } from "next";
import Link from "next/link";
import { PersonState } from "@/components/admin/staff-ui";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getPeople } from "@/lib/staff-data";
import { can, teamNames } from "@/lib/teams";

export const metadata: Metadata = { title: "People" };

export default async function PeoplePage() {
  const user = await requireUser();
  const manages = can(user, "people");
  const people = await getPeople(manages);
  return (
    <>
      <PageTitle title="People" sub="Everyone who works here.">
        {manages && (
          <Link className="button" href="/admin/people/new">
            Add someone
          </Link>
        )}
      </PageTitle>
      <div className="sheet">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Team</th>
              <th>Contact</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {people.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link href={`/admin/people/${p.id}`}>{p.name}</Link>
                  <small>{p.job_title}</small>
                </td>
                <td>{teamNames(p.teams)}</td>
                <td>
                  <a href={`mailto:${p.email}`}>{p.email}</a>
                  <small>{p.phone}</small>
                </td>
                <td>
                  <PersonState person={p} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
