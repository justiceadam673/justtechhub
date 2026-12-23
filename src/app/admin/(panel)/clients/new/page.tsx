import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { ClientFields, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { createClient } from "../../../actions";

export const metadata: Metadata = { title: "Add a client" };

export default async function NewClientPage() {
  await requireUser("clients");
  return (
    <>
      <PageTitle title="Add a client" />
      <ActionForm action={createClient} submit="Add client" className="card">
        <ClientFields />
      </ActionForm>
    </>
  );
}
