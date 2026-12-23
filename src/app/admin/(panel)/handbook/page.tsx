import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { getHandbook } from "@/lib/staff-data";
import { TEAMS } from "@/lib/teams";

export const metadata: Metadata = { title: "Handbook" };

export default async function HandbookPage() {
  await requireUser();
  const pages = await getHandbook();
  const groups = Map.groupBy(pages, (p) => (p.team ? TEAMS[p.team].name : "The whole company"));
  return (
    <>
      <PageTitle title="Handbook" sub="How the company works, written down once. Every employee can read it and add to it.">
        <Link className="button" href="/admin/handbook/new">
          Write a page
        </Link>
      </PageTitle>
      {pages.length ? (
        [...groups].map(([name, list]) => (
          <section key={name}>
            <h2>{name}</h2>
            <ul className="rows">
              {list.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/handbook/${p.id}`}>
                    <strong>{p.title}</strong>
                    <span>Changed {formatDateTime(p.updated_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <p className="empty">Nothing here yet. Good first pages: how a project runs from start to finish, and what to do on your first day.</p>
      )}
    </>
  );
}
