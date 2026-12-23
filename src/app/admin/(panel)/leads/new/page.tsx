import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { LeadFields, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getPackages, getSettings } from "@/lib/data";
import { createLead } from "../../../actions";

export const metadata: Metadata = { title: "Add a lead" };

export default async function NewLeadPage() {
  await requireUser();
  const [packages, { currency }] = await Promise.all([getPackages(), getSettings()]);
  return (
    <>
      <PageTitle title="Add a lead" />
      <ActionForm action={createLead} submit="Add lead" className="card">
        <LeadFields packages={packages} currency={currency} />
      </ActionForm>
    </>
  );
}
