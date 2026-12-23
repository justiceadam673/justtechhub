import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getKit, getSalesSettings } from "@/lib/outreach-data";
import { BLANKS, STOP_LINE, withStopLine, writeMessage } from "@/lib/sales-message";
import { resetSalesMessage, saveSalesMessage } from "../../../outreach-actions";

export const metadata: Metadata = { title: "Sales message" };

export default async function SalesMessagePage() {
  const user = await requireUser("company");
  const [{ templates, offer, resets }, kit] = await Promise.all([getSalesSettings(), getKit(user)]);
  const example = { business: "Bright Star Salon", kind: "beauty", hasWebsite: false, firstWritten: null };
  return (
    <>
      <PageTitle title="Sales message" sub="What businesses get when you write to them from Find clients. You can still change each one before you send it.">
        <Link className="button quiet" href="/admin/find">
          Back to Find clients
        </Link>
      </PageTitle>
      <div className="split wide-left">
        <div>
          <ActionForm key={resets} action={saveSalesMessage} submit="Save" className="card">
            <div className="fields">
              <Field label="Early discount, in %" hint="Leave empty for no discount.">
                <input name="percent" inputMode="numeric" defaultValue={offer.percent || ""} maxLength={2} />
              </Field>
              <Field label="Days to reply" hint="Counted from your first message to each business. After that, their discount is over.">
                <input name="days" inputMode="numeric" defaultValue={offer.days} required maxLength={3} />
              </Field>
              <Field label="WhatsApp message" wide>
                <textarea name="whatsapp" rows={14} defaultValue={templates.whatsapp} required maxLength={1500} />
              </Field>
              <Field label="Email subject" wide>
                <input name="subject" defaultValue={templates.subject} required maxLength={150} />
              </Field>
              <Field label="Email" wide hint={`Every message also ends with: “${STOP_LINE}”`}>
                <textarea name="email" rows={24} defaultValue={templates.email} required maxLength={5000} />
              </Field>
            </div>
          </ActionForm>
          <ActionForm
            action={resetSalesMessage}
            submit="Put back the first wording"
            buttonClass="link-danger"
            confirm="Replace your wording with the first one? Your discount stays."
          />
        </div>
        <section>
          <h2>Words that get filled in</h2>
          <dl className="card sales-blanks">
            {Object.entries(BLANKS).map(([name, what]) => (
              <div key={name}>
                <dt>{`{${name}}`}</dt>
                <dd>{what}</dd>
              </div>
            ))}
          </dl>
          <h2>How WhatsApp looks to a salon</h2>
          <p className="card sales-preview">{withStopLine(writeMessage(templates.whatsapp, example, kit))}</p>
          <h2>How the email looks</h2>
          <p className="card sales-preview">{withStopLine(writeMessage(templates.email, example, kit))}</p>
        </section>
      </div>
    </>
  );
}
