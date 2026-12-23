import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { OpeningFields } from "@/components/admin/staff-ui";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { saveOpening } from "../../../people-actions";

export const metadata: Metadata = { title: "Add a job" };

export default async function NewOpeningPage() {
  await requireUser("people");
  return (
    <>
      <PageTitle title="Add a job" />
      <ActionForm action={saveOpening.bind(null, null)} submit="Add job" className="card">
        <OpeningFields />
      </ActionForm>
    </>
  );
}
