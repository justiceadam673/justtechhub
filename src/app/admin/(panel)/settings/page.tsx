import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { CURRENCIES } from "@/lib/money";
import { changePassword, saveSettings } from "../../actions";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireUser();
  const s = await getSettings();
  return (
    <>
      <PageTitle title="Settings" />
      <h2>Company</h2>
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
          <Field label="Email" hint="Contact details here appear on the website.">
            <input name="email" type="email" defaultValue={s.email} />
          </Field>
          <Field label="Phone">
            <input name="phone" type="tel" defaultValue={s.phone} />
          </Field>
          <Field label="WhatsApp number" hint="Include the country code, for example +234…">
            <input name="whatsapp" type="tel" defaultValue={s.whatsapp} />
          </Field>
        </div>
      </ActionForm>
      <h2>Password</h2>
      <ActionForm action={changePassword} submit="Change password" className="card" resetOnSuccess>
        <div className="fields">
          <Field label="Current password">
            <input name="current" type="password" autoComplete="current-password" required />
          </Field>
          <Field label="New password" hint="At least 10 characters.">
            <input name="next" type="password" autoComplete="new-password" required minLength={10} />
          </Field>
        </div>
      </ActionForm>
    </>
  );
}
