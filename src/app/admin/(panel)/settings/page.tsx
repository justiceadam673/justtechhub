import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle } from "@/components/admin/ui";
import { canSendAlerts, getAlertAddress, getAlertProblem } from "@/lib/alerts";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { CURRENCIES } from "@/lib/money";
import { getPayProblem, payMode, WEBHOOK_URL } from "@/lib/paystack";
import { saveAlerts, saveSettings } from "../../actions";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireUser("company");
  const [s, address, problem, payProblem] = await Promise.all([getSettings(), getAlertAddress(), getAlertProblem(), getPayProblem()]);
  const mode = payMode();
  return (
    <>
      <PageTitle title="Settings" sub="Details of the company." />
      <ActionForm action={saveSettings} submit="Save" className="card">
        <div className="fields">
          <Field label="Company name">
            <input name="company_name" defaultValue={s.company_name} required maxLength={120} />
          </Field>
          <Field label="Currency" hint="Can’t be changed once you have projects.">
            <select name="currency" defaultValue={s.currency}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Naira for one dollar" hint="Shows dollar prices beside naira ones. Leave empty to hide them.">
            <input name="usd_rate" inputMode="decimal" defaultValue={s.usd_rate} maxLength={9} />
          </Field>
          <Field label="Email" hint="Contact details here appear on the website.">
            <input name="email" type="email" defaultValue={s.email} />
          </Field>
          <Field label="Phone">
            <input name="phone" type="tel" defaultValue={s.phone} />
          </Field>
          <Field label="WhatsApp number" hint="Include the country code, for example +234…">
            <input name="whatsapp" type="tel" defaultValue={s.whatsapp} />
          </Field>
          <Field label="Bank details" hint="Shown on invoices and on a client’s private payment page." wide>
            <textarea name="bank_details" rows={3} defaultValue={s.bank_details} maxLength={600} />
          </Field>
        </div>
      </ActionForm>

      <h2>Online payments</h2>
      {mode !== "off" && payProblem && <p className="notice">The last try to open a payment page didn’t work. {payProblem}</p>}
      <section className="card agreement-next">
        {mode === "off" ? (
          <p>
            Off. To turn them on, open an account at{" "}
            <a href="https://dashboard.paystack.com/#/signup" target="_blank" rel="noreferrer">
              paystack.com
            </a>
            , copy its test secret key, add it in Vercel as PAYSTACK_SECRET_KEY and redeploy.
          </p>
        ) : mode === "test" ? (
          <p>
            Test mode. Open a project’s payment page while you are signed in to try it. Clients can’t see the online payment form yet, and test payments are never
            counted. To go live, put your live secret key in Vercel in place of the test one and redeploy.
          </p>
        ) : (
          <p>Live. Clients can pay online, and each payment is marked as paid by itself.</p>
        )}
        <p>
          If a client closes the page too early, their payment is still found within about an hour, or as soon as you open the project. To have it recorded at
          once, save this as the webhook URL in Paystack. If another site’s address is already there, leave it, because that site needs it.
        </p>
        <input readOnly value={WEBHOOK_URL} aria-label="Webhook URL" />
      </section>

      <h2>Email alerts</h2>
      {!canSendAlerts() ? (
        <p className="notice">
          Alerts are off. To turn them on, open a free account at{" "}
          <a href="https://resend.com/signup" target="_blank" rel="noreferrer">
            resend.com
          </a>
          , create a key, add it in Vercel as RESEND_API_KEY and redeploy.
        </p>
      ) : (
        problem && <p className="notice">The last alert didn’t go out. {problem}</p>
      )}
      <ActionForm action={saveAlerts} submit="Save and send a test" pendingLabel="Sending…" className="card">
        <Field label="Send alerts to" hint="You get an email here for each new enquiry, application, message and online payment.">
          <input name="alert_email" type="email" defaultValue={address} required maxLength={200} />
        </Field>
      </ActionForm>
    </>
  );
}
