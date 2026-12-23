import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { AgreementDocument } from "@/components/AgreementDocument";
import { AgreementTag } from "@/components/admin/AgreementTag";
import { PrintButton } from "@/components/admin/PrintButton";
import { PageTitle } from "@/components/admin/ui";
import { agreementPath, getAgreement } from "@/lib/agreement-data";
import { requireUser } from "@/lib/auth";
import { whatsappNumber } from "@/lib/outreach";
import { SITE_URL } from "@/lib/site-url";
import { can } from "@/lib/teams";
import { acceptAgreement, withdrawAgreement } from "../../../agreement-actions";

export const metadata: Metadata = { title: "Agreement" };

export default async function AgreementPage({ params }: PageProps<"/admin/agreements/[id]">) {
  const user = await requireUser("prices");
  const id = Number((await params).id);
  const a = Number.isInteger(id) ? await getAgreement(id) : undefined;
  if (!a) notFound();
  const link = SITE_URL + agreementPath(a.token);
  const message = `Hello ${a.client_name.split(" ")[0]}, here is your agreement with ${a.company_name}. Please read it, then sign it at the bottom of the page: ${link}`;
  const whatsapp = whatsappNumber(a.client_phone);

  return (
    <>
      <PageTitle title={a.client_business || a.client_name} sub={a.title}>
        <AgreementTag status={a.status} />
        {a.project_id && (
          <Link className="button" href={`/admin/projects/${a.project_id}`}>
            Open the project
          </Link>
        )}
        {a.lead_id && can(user, "leads") && (
          <Link className="button quiet" href={`/admin/leads/${a.lead_id}`}>
            Open the lead
          </Link>
        )}
      </PageTitle>

      {a.status === "sent" && (
        <section className="card agreement-next">
          <h2>Send it to the client</h2>
          <p>They read and sign it at this private address. No email is sent for you.</p>
          <input readOnly value={link} aria-label="Link for the client" />
          <div>
            {whatsapp && (
              <a className="button" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
                Open in WhatsApp
              </a>
            )}
            {a.client_email && (
              <a
                className="button quiet"
                href={`mailto:${a.client_email}?subject=${encodeURIComponent(`Your agreement with ${a.company_name}`)}&body=${encodeURIComponent(message)}`}
              >
                Open in email
              </a>
            )}
          </div>
        </section>
      )}
      {a.status === "signed" && (
        <section className="card agreement-next">
          <h2>{a.signature_name} has signed</h2>
          <p>Accepting signs it for {a.company_name} in your name. It also adds the client and sets up the project with its payments.</p>
          <ActionForm
            action={acceptAgreement.bind(null, id)}
            submit="Accept the agreement"
            pendingLabel="Accepting…"
            confirm={`Accept this agreement for ${a.company_name}? Both sides are then bound by it.`}
          />
        </section>
      )}

      <div className="card agreement-card">
        <AgreementDocument agreement={a} />
      </div>
      {a.signed_at && (
        <p className="agreement-record">
          Signed from internet address {a.signed_ip}, using {a.signed_device || "an unknown browser"}.
        </p>
      )}
      <div className="agreement-tools">
        <PrintButton />
        {(a.status === "sent" || a.status === "signed") && (
          <ActionForm
            action={withdrawAgreement.bind(null, id)}
            submit="Withdraw this agreement"
            pendingLabel="Withdrawing…"
            buttonClass="link-danger"
            confirm="Withdraw this agreement? The client can’t sign it after that."
          />
        )}
      </div>
    </>
  );
}
