import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Field, PackageSelect, PageTitle } from "@/components/admin/ui";
import { packageScope } from "@/lib/agreements";
import { getApplication } from "@/lib/application-data";
import { requireUser } from "@/lib/auth";
import { getLead, getPackages, getSettings } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { formatMoney, moneyInput } from "@/lib/money";
import { PLAN_IDS, PLANS } from "@/lib/plans";
import { quoteScope } from "@/lib/quote";
import { createAgreement } from "../../../agreement-actions";

export const metadata: Metadata = { title: "New agreement" };

export default async function NewAgreementPage({ searchParams }: PageProps<"/admin/agreements/new">) {
  await requireUser("prices");
  const id = Number((await searchParams).lead);
  const [lead, packages, settings] = await Promise.all([Number.isInteger(id) ? getLead(id) : undefined, getPackages(), getSettings()]);
  if (!lead) notFound();
  const application = await getApplication(lead.id);
  const quote = application?.quote;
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
              <input name="title" defaultValue={quote ? `${quote.package_name} for ${lead.business}` : chosen?.name} required maxLength={200} />
            </Field>
            <Field label="Package">
              <PackageSelect packages={packages} value={lead.package_id} />
            </Field>
            <Field label={`Price before discount (${settings.currency})`} hint={quote?.from ? "Part of this has only a starting price. Agree the exact amount first." : undefined}>
              <input name="full_minor" inputMode="decimal" defaultValue={moneyInput(quote?.price_minor ?? lead.value_minor ?? chosen?.price_minor)} required />
            </Field>
            <Field
              label={`Discount (${settings.currency})`}
              hint={quote?.upfront_minor ? "Filled in with 5% off for paying all at once." : "Leave empty for none."}
            >
              <input name="discount_minor" inputMode="decimal" defaultValue={moneyInput(quote?.upfront_minor || null)} />
            </Field>
            <Field label="Payment plan">
              <select name="plan" defaultValue={lead.plan ?? "50_30_20"}>
                {PLAN_IDS.map((p) => (
                  <option key={p} value={p}>
                    {PLANS[p].name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Delivery" hint="For example: 3 weeks after the first payment" wide>
              <input name="delivery" defaultValue={quote?.delivery ?? chosen?.delivery} maxLength={120} />
            </Field>
            <Field label="What you will build" hint="Be exact. The client can ask for everything written here. Start a line with “- ” for a list." wide>
              <textarea name="scope" rows={12} defaultValue={quote ? quoteScope(quote) : chosen && packageScope(chosen)} required maxLength={8000} />
            </Field>
          </div>
        </ActionForm>
        <section className="card">
          <h2>What they told you</h2>
          <p style={{ whiteSpace: "pre-line" }}>{lead.problem || "Nothing written down yet."}</p>
          {application?.discount_minor && (
            <p>
              They asked for {formatMoney(application.discount_minor, application.currency)} off, on top of any discount above.
              {application.answers.discount_reason && ` Their reason: ${application.answers.discount_reason}`}
            </p>
          )}
          {lead.wanted_by && <p>They need it by {formatDate(lead.wanted_by)}.</p>}
        </section>
      </div>
    </>
  );
}
