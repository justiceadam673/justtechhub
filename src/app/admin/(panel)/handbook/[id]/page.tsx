import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { HandbookFields } from "@/components/admin/staff-ui";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { getHandbookPage } from "@/lib/staff-data";
import { mayEditPage, TEAMS } from "@/lib/teams";
import { deletePage, savePage } from "../../../people-actions";

export const metadata: Metadata = { title: "Handbook" };

export default async function HandbookEntryPage({ params }: PageProps<"/admin/handbook/[id]">) {
  const user = await requireUser();
  const id = Number((await params).id);
  const page = Number.isInteger(id) ? await getHandbookPage(id) : undefined;
  if (!page) notFound();
  return (
    <>
      <PageTitle
        title={page.title}
        sub={`For ${page.team ? TEAMS[page.team].name : "the whole company"}. Written by ${page.author}, changed ${formatDateTime(page.updated_at)}.`}
      />
      <div className="card written">{page.body}</div>
      {mayEditPage(user, page) && (
        <details key={page.updated_at.getTime()} className="card package-edit lower">
          <summary>
            <strong>Change this page</strong>
          </summary>
          <ActionForm action={savePage.bind(null, id)} submit="Save">
            <HandbookFields page={page} />
          </ActionForm>
          <ActionForm
            action={deletePage.bind(null, id)}
            submit="Delete this page"
            pendingLabel="Deleting…"
            buttonClass="link-danger"
            confirm={`Delete “${page.title}”? This can’t be undone.`}
          />
        </details>
      )}
    </>
  );
}
