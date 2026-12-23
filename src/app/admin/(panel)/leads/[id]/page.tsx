import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { StageSelect } from "@/components/admin/StageSelect";
import { Field, LeadFields, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getLead, getLeadNotes, getPackages, getSettings } from "@/lib/data";
import { formatDateTime } from "@/lib/dates";
import { firstMessage, whatsappNumber } from "@/lib/outreach";
import { addNote, deleteLead, setStage, updateLead, winLead } from "../../../actions";

export const metadata: Metadata = { title: "Lead" };

export default async function LeadPage({ params }: PageProps<"/admin/leads/[id]">) {
  await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [lead, notes, packages, { currency, company_name }] = await Promise.all([getLead(id), getLeadNotes(id), getPackages(), getSettings()]);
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
        <StageSelect action={setStage.bind(null, id)} stage={lead.stage} name={lead.name} />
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
          <LeadFields lead={lead} packages={packages} currency={currency} />
        </ActionForm>
        <section>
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
          <ol className="history">
            {notes.map((n) => (
              <li key={n.id}>
                <time>{formatDateTime(n.created_at)}</time>
                <p>{n.body}</p>
              </li>
            ))}
            <li>
              <time>{formatDateTime(lead.created_at)}</time>
              <p>Added from: {lead.source}.</p>
            </li>
          </ol>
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
