import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { HandbookFields } from "@/components/admin/staff-ui";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { TEAM_IDS } from "@/lib/teams";
import { savePage } from "../../../people-actions";

export const metadata: Metadata = { title: "Write a page" };

export default async function NewHandbookPage({ searchParams }: PageProps<"/admin/handbook/new">) {
  await requireUser();
  const { team } = await searchParams;
  return (
    <>
      <PageTitle title="Write a page" />
      <ActionForm action={savePage.bind(null, null)} submit="Save page" className="card">
        <HandbookFields page={{ team: TEAM_IDS.find((t) => t === team) ?? null }} />
      </ActionForm>
    </>
  );
}
