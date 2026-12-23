import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Field, PackageSelect, PageTitle } from "@/components/admin/ui";
import { packageScope } from "@/lib/agreements";
import { requireUser } from "@/lib/auth";
import { getLead, getPackages, getSettings } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { moneyInput } from "@/lib/money";
import { PLAN_IDS, PLANS } from "@/lib/plans";
import { createAgreement } from "../../../agreement-actions";

export const metadata: Metadata = { title: "New agreement" };

export default async function NewAgreementPage({ searchParams }: PageProps<"/admin/agreements/new">) {
  await requireUser("prices");
  const id = Number((await searchParams).lead);
  const [lead, packages, settings] = await Promise.all([Number.isInteger(id) ? getLead(id) : undefined, getPackages(), getSettings()]);
  if (!lead) notFound();
  const chosen = packages.find((p) => p.id === lead.package_id);
  return (
    <>
      <PageTitle title="New agreement" sub={`For ${lead.business || lead.name}. Once it’s made, it can’t be edited, only withdrawn.`} />
      {!settings.agreement_terms && (
        <p className="notice">
          The agreement terms aren’t saved yet. <Link href="/admin/agreements/terms">Read the draft terms</Link>
        </p>
      )}
      <div className="split wide-left">
        <ActionForm action={createAgreement.bind(null, lead.id)} submit="Make the agreement" className="card">
          <div className="fields">
            <Field label="Project name">
              <input name="title" defaultValue={chosen?.name} required maxLength={200} />
            </Field>
            <Field label="Package">
              <PackageSelect packages={packages} value={lead.package_id} />
            </Field>
            <Field label={`Full price (${settings.currency})`}>
              <input name="price_minor" inputMode="decimal" defaultValue={moneyInput(lead.value_minor ?? chosen?.price_minor)} required />
            </Field>
            <Field label="Payment plan">
              <select name="plan" defaultValue={lead.plan ?? "70_30"}>
                {PLAN_IDS.map((p) => (
                  <option key={p} value={p}>
                    {PLANS[p].name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Delivery" hint="For example: 3 weeks after the first payment" wide>
              <input name="delivery" defaultValue={chosen?.delivery} maxLength={120} />
            </Field>
            <Field label="What you will build" hint="Be exact. The client can ask for everything written here. Start a line with “- ” for a list." wide>
              <textarea name="scope" rows={12} defaultValue={chosen && packageScope(chosen)} required maxLength={8000} />
            </Field>
          </div>
        </ActionForm>
        <section className="card">
          <h2>What they told you</h2>
          <p style={{ whiteSpace: "pre-line" }}>{lead.problem || "Nothing written down yet."}</p>
          {lead.wanted_by && <p>They need it by {formatDate(lead.wanted_by)}.</p>}
        </section>
      </div>
    </>
  );
}
