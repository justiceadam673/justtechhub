import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { teamNames } from "@/lib/teams";
import { changePassword } from "../../actions";
import { updateMyDetails } from "../../people-actions";

export const metadata: Metadata = { title: "Your account" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <>
      <PageTitle title="Your account" sub={[user.job_title, teamNames(user.teams)].filter(Boolean).join(", ")}>
        <Link className="button quiet" href={`/admin/people/${user.id}`}>
          See your profile
        </Link>
      </PageTitle>
      <ActionForm action={updateMyDetails} submit="Save" className="card">
        <div className="fields">
          <Field label="Your name">
            <input name="name" defaultValue={user.name === user.email ? "" : user.name} required maxLength={200} autoComplete="name" />
          </Field>
          <Field label="Phone or WhatsApp" hint="Your colleagues can see this.">
            <input name="phone" type="tel" defaultValue={user.phone} maxLength={40} autoComplete="tel" />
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
