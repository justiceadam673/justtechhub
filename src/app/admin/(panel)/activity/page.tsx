import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { getActivity } from "@/lib/staff-data";

export const metadata: Metadata = { title: "Activity" };

export default async function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  await requireUser("company");
  const before = Number((await searchParams).before);
  const items = await getActivity(Number.isInteger(before) && before > 0 ? before : undefined);
  return (
    <>
      <PageTitle title="Activity" sub="Who changed money, clients, projects, staff or settings, newest first." />
      {items.length ? (
        <ul className="rows">
          {items.map((a) => (
            <li key={a.id}>
              <div>
                <strong>{a.person}</strong>
                <p>{a.href ? <Link href={a.href}>{a.body}</Link> : a.body}</p>
              </div>
              <time className="count">{formatDateTime(a.created_at)}</time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Nothing has happened yet.</p>
      )}
      {items.length === 100 && (
        <p className="aside-note">
          <Link href={`/admin/activity?before=${items.at(-1)!.id}`}>Show older</Link>
        </p>
      )}
    </>
  );
}
