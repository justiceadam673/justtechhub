import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle, ProjectFields } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getClients, getLead, getPackages, getSettings } from "@/lib/data";
import { today } from "@/lib/dates";
import { createProject } from "../../../actions";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage({ searchParams }: PageProps<"/admin/projects/new">) {
  await requireUser("prices");
  const query = await searchParams;
  const [clients, packages, { currency }, lead] = await Promise.all([
    getClients(),
    getPackages(),
    getSettings(),
    Number.isInteger(Number(query.lead)) ? getLead(Number(query.lead)) : undefined,
  ]);
  const price = lead?.value_minor ?? packages.find((p) => p.id === lead?.package_id)?.price_minor ?? undefined;

  return (
    <>
      <PageTitle title="New project" sub="The price is split into payments for you. Work can start once the first one is in." />
      {clients.length ? (
        <ActionForm action={createProject} submit="Create project" className="card">
          <div className="fields">
            <Field label="Client">
              <select name="client_id" defaultValue={typeof query.client === "string" ? query.client : ""} required>
                <option value="">Choose a client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.business ? `${c.name}, ${c.business}` : c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="First payment due">
              <input name="first_due" type="date" defaultValue={today()} required />
            </Field>
            <ProjectFields
              project={{ package_id: lead?.package_id, price_minor: price, summary: lead?.problem }}
              packages={packages}
              currency={currency}
            />
          </div>
        </ActionForm>
      ) : (
        <p className="empty">
          A project needs a client. <Link href="/admin/clients/new">Add a client first</Link>
        </p>
      )}
    </>
  );
}
