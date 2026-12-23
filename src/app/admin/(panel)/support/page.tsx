import type { Metadata } from "next";
import Link from "next/link";
import { PriorityTag } from "@/components/admin/staff-ui";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { getTickets } from "@/lib/staff-data";
import { TICKET_STATUSES } from "@/lib/staff-types";

export const metadata: Metadata = { title: "Support" };

export default async function SupportPage({ searchParams }: PageProps<"/admin/support">) {
  const user = await requireUser("support");
  const all = (await searchParams).show === "all";
  const tickets = await getTickets(user, { open: !all });
  return (
    <>
      <PageTitle title="Support" sub="Problems and questions from clients, most urgent first.">
        <Link className="button" href="/admin/support/new">
          Add a request
        </Link>
      </PageTitle>
      <nav className="tabs" aria-label="Which requests">
        <Link href="/admin/support" aria-current={all ? undefined : "page"}>
          Open
        </Link>
        <Link href="/admin/support?show=all" aria-current={all ? "page" : undefined}>
          All, with solved ones
        </Link>
      </nav>
      {tickets.length ? (
        <div className="sheet">
          <table>
            <thead>
              <tr>
                <th>Request</th>
                <th>Status</th>
                <th>Handled by</th>
                <th>Received</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.id}>
                  <td>
                    <Link href={`/admin/support/${t.id}`}>{t.subject}</Link>
                    <small>{[t.client_name, t.project_title].filter(Boolean).join(", ")}</small>
                  </td>
                  <td>
                    <div className="tags">
                      <span className={`tag tag-${t.status}`}>{TICKET_STATUSES[t.status]}</span>
                      {t.status !== "solved" && <PriorityTag priority={t.priority} />}
                    </div>
                  </td>
                  <td>{t.assignee ?? "Nobody yet"}</td>
                  <td>{formatDateTime(t.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">{all ? "No requests yet. Add one when a client reports a problem." : "No client is waiting for help."}</p>
      )}
    </>
  );
}
