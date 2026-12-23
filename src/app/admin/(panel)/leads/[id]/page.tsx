import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { AgreementTag } from "@/components/admin/AgreementTag";
import { ApplicationCard } from "@/components/admin/ApplicationCard";
import { AutoSelect } from "@/components/admin/AutoSelect";
import { Notes } from "@/components/admin/staff-ui";
import { Field, LeadFields, PageTitle } from "@/components/admin/ui";
import { getAgreements } from "@/lib/agreement-data";
import { getApplication } from "@/lib/application-data";
import { requireUser } from "@/lib/auth";
import { getLead, getLeadNotes, getPackages, getSettings } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { firstMessage, whatsappNumber } from "@/lib/outreach";
import { PLANS } from "@/lib/plans";
import { getPeople } from "@/lib/staff-data";
import { can } from "@/lib/teams";
import { STAGE_LABEL } from "@/lib/types";
import { addNote, deleteLead, setStage, updateLead, winLead } from "../../../actions";

export const metadata: Metadata = { title: "Lead" };

export default async function LeadPage({ params }: PageProps<"/admin/leads/[id]">) {
  const user = await requireUser("leads");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [lead, notes, packages, { currency, company_name }, people, agreements, application] = await Promise.all([
    getLead(id),
    getLeadNotes(id),
    getPackages(),
    getSettings(),
    getPeople(),
    can(user, "prices") ? getAgreements(id) : [],
    can(user, "prices") ? getApplication(id) : undefined,
  ]);
  if (!lead) notFound();
  const whatsapp = whatsappNumber(lead.phone);
  const message = firstMessage(lead, company_name);
  const digits = lead.phone.replace(/\D/g, "");

  return (
    <>
      <PageTitle
        title={lead.name}
        sub={
          <>
            {lead.business && `${lead.business}. `}
            {lead.email && <a href={`mailto:${lead.email}`}>{lead.email}</a>}
            {lead.email && digits && " or "}
            {digits && <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}>{lead.phone}</a>}
          </>
        }
      >
        <AutoSelect action={setStage.bind(null, id)} value={lead.stage} options={STAGE_LABEL} label={`Stage for ${lead.name}`} />
        {lead.client_id ? (
          <Link className="button" href={`/admin/clients/${lead.client_id}`}>
            Open client
          </Link>
        ) : (
          <form action={winLead.bind(null, id)}>
            <button className="button">Won: set up the project</button>
          </form>
        )}
      </PageTitle>

      <div className="split wide-left">
        <ActionForm action={updateLead.bind(null, id)} submit="Save" className="card">
          <LeadFields lead={lead} packages={packages} currency={currency} people={people} />
        </ActionForm>
        <section>
          {application && <ApplicationCard application={application} />}
          {(lead.plan || can(user, "prices")) && (
            <div className="card agreement-next">
              <h2>Agreement</h2>
              {lead.plan && (
                <p>
                  Applied on the website. Wants to pay {PLANS[lead.plan].name}
                  {lead.wanted_by && ` and needs it by ${formatDate(lead.wanted_by)}`}.
                </p>
              )}
              {agreements.map((a) => (
                <p key={a.id}>
                  <Link href={`/admin/agreements/${a.id}`}>
                    {a.title}, {formatMoney(a.price_minor, a.currency)}
                  </Link>{" "}
                  <AgreementTag status={a.status} />
                </p>
              ))}
              {can(user, "prices") && !agreements.some((a) => a.status !== "withdrawn") && (
                <Link className="button" href={`/admin/agreements/new?lead=${id}`}>
                  Prepare an agreement
                </Link>
              )}
            </div>
          )}
          {lead.stage === "new" && (whatsapp || lead.email) && (
            <div className="card first-message">
              <h2>First message</h2>
              <p>{message}</p>
              <div>
                {whatsapp && (
                  <a
                    className="button"
                    href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open in WhatsApp
                  </a>
                )}
                {lead.email && (
                  <a
                    className="button quiet"
                    href={`mailto:${lead.email}?subject=${encodeURIComponent(`A question for ${lead.business || lead.name}`)}&body=${encodeURIComponent(message)}`}
                  >
                    Open in email
                  </a>
                )}
              </div>
              <small>You can change the words before you send it.</small>
            </div>
          )}
          <h2>History</h2>
          <ActionForm action={addNote.bind(null, id)} submit="Add note" resetOnSuccess className="card">
            <Field label="What happened?">
              <textarea name="body" rows={3} required maxLength={4000} />
            </Field>
            <Field label="Follow up on" hint="Leave empty to keep the current date.">
              <input type="date" name="next_follow_up" />
            </Field>
          </ActionForm>
          <Notes notes={[...notes, { id: 0, author: null, body: `Added from: ${lead.source}.`, created_at: lead.created_at }]} />
          <ActionForm
            action={deleteLead.bind(null, id)}
            submit="Delete this lead"
            pendingLabel="Deleting…"
            buttonClass="link-danger"
            confirm={`Delete ${lead.name} and their history? This can’t be undone.`}
          />
        </section>
      </div>
    </>
  );
}
