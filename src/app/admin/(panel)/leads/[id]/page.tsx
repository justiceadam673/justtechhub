import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { AgreementTag } from "@/components/admin/AgreementTag";
import { ApplicationCard } from "@/components/admin/ApplicationCard";
import { AutoSelect } from "@/components/admin/AutoSelect";
import { Notes } from "@/components/admin/staff-ui";
import { OfferNotice, SalesKit, SalesMessage } from "@/components/admin/SalesMessage";
import { Field, LeadFields, PageTitle } from "@/components/admin/ui";
import { getAgreements } from "@/lib/agreement-data";
import { getApplication } from "@/lib/application-data";
import { requireUser } from "@/lib/auth";
import { getLead, getLeadNotes, getPackages, getSettings } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { firstReply, whatsappNumber } from "@/lib/outreach";
import { getKit, hasStopped, getWritten } from "@/lib/outreach-data";
import { PLANS } from "@/lib/plans";
import { mailLink, whatsappLink } from "@/lib/sales-message";
import { getPeople } from "@/lib/staff-data";
import { can } from "@/lib/teams";
import { STAGE_LABEL } from "@/lib/types";
import { addNote, deleteLead, setStage, updateLead, winLead } from "../../../actions";
import { allowOutreach, stopOutreach } from "../../../outreach-actions";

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
  const [kit, stopped, written] = await Promise.all([getKit(user), hasStopped(lead), getWritten([id])]);
  const before = written.get(id);
  const whatsapp = whatsappNumber(lead.phone);
  const message = firstReply(lead.name, company_name);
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
          {lead.source === "Outreach" && stopped && (
            <div className="card first-message">
              <h2>They asked us to stop</h2>
              <p>Please don’t write to them unless they contact you first.</p>
              <ActionForm action={allowOutreach.bind(null, id)} submit="Allow messages again" buttonClass="button quiet" />
            </div>
          )}
          {lead.source === "Outreach" && !stopped && (lead.stage === "new" || lead.stage === "contacted") && (whatsapp || lead.email) && (
            <div className="card first-message">
              <h2>{lead.gig_title === null ? "Sales message" : "Answer their post"}</h2>
              <SalesKit kit={kit}>
                {lead.gig_title === null && <OfferNotice kit={kit} firstWritten={before?.first} mayChange={can(user, "company")} ownWording={!lead.site_faults?.length} />}
                <SalesMessage
                  key={`${lead.name}${lead.business}${lead.phone}${lead.email}${kit.offer.percent}`}
                  to={{ business: lead.business || lead.name, kind: lead.map_kind, hasWebsite: lead.has_website, firstWritten: before?.first ?? null, phone: lead.phone, email: lead.email,
                    gig: lead.gig_title === null ? null : { title: lead.gig_title, kind: lead.gig_kind ?? "" }, faults: lead.site_faults }}
                  target={{ lead: id }}
                  opened={before?.channels ?? []}
                />
              </SalesKit>
              <ActionForm
                action={stopOutreach.bind(null, id)}
                submit="They asked us to stop"
                buttonClass="link-danger"
                confirm={`Stop writing to ${lead.business || lead.name}? The lead moves to Lost.`}
              />
            </div>
          )}
          {lead.source !== "Outreach" && lead.stage === "new" && (whatsapp || lead.email) && (
            <div className="card first-message">
              <h2>First message</h2>
              <p>{message}</p>
              <div>
                {whatsapp && (
                  <a className="button" href={whatsappLink(whatsapp, message)} target="_blank" rel="noreferrer">
                    Open in WhatsApp
                  </a>
                )}
                {lead.email && (
                  <a className="button quiet" href={mailLink(lead.email, `A question for ${lead.business || lead.name}`, message)}>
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
