import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle } from "@/components/admin/ui";
import { DRAFT_TERMS } from "@/lib/agreements";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { saveTerms } from "../../../agreement-actions";

export const metadata: Metadata = { title: "Agreement terms" };

export default async function TermsPage() {
  await requireUser("company");
  const { agreement_terms } = await getSettings();
  return (
    <>
      <PageTitle title="Agreement terms" sub="The rules every client signs, printed after what you build and what it costs." />
      {!agreement_terms && (
        <p className="notice">
          This is a draft, and it would bind your company. Read every part, change what isn’t right and have a lawyer check it. Agreements can go out once you
          save.
        </p>
      )}
      <ActionForm action={saveTerms} submit={agreement_terms ? "Save" : "Save and start using these terms"} className="card">
        <Field label="Terms" hint="Start a heading with “## ”. Agreements already sent keep the terms they were sent with." wide>
          <textarea name="terms" rows={30} defaultValue={agreement_terms || DRAFT_TERMS} required maxLength={20000} />
        </Field>
      </ActionForm>
    </>
  );
}
