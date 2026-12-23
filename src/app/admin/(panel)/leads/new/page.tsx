import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { LeadFields, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getPackages, getSettings } from "@/lib/data";
import { getPeople } from "@/lib/staff-data";
import { createLead } from "../../../actions";

export const metadata: Metadata = { title: "Add a lead" };

export default async function NewLeadPage() {
  const user = await requireUser("leads");
  const [packages, { currency }, people] = await Promise.all([getPackages(), getSettings(), getPeople()]);
  return (
    <>
      <PageTitle title="Add a lead" />
      <ActionForm action={createLead} submit="Add lead" className="card">
        <LeadFields packages={packages} currency={currency} people={people} me={user.id} />
      </ActionForm>
    </>
  );
}
