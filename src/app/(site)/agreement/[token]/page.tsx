import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { AgreementDocument } from "@/components/AgreementDocument";
import { PrintButton } from "@/components/admin/PrintButton";
import { ContactLinks } from "@/components/site/ContactLinks";
import { PageHero } from "@/components/site/PageHero";
import { SignaturePad } from "@/components/site/SignaturePad";
import { readAgreement } from "@/lib/agreement-data";
import { getInstallments, getProject, getSettings } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { nextPart, payPath } from "@/lib/paystack";
import { sign } from "../../apply/actions";

export const metadata: Metadata = { title: "Your agreement", robots: { index: false, follow: false }, referrer: "no-referrer" };

const OPENING = {
  sent: ["Read it. Then sign it.", "This is the whole agreement. Ask us about anything that isn’t clear before you sign."],
  signed: ["Signed. Thank you.", "We check it and accept it next. Come back to this link to see when we have."],
  accepted: ["We have a deal.", "Both sides have agreed. Work begins once your first payment has arrived."],
  withdrawn: ["This agreement was withdrawn.", "It can’t be signed any more. Contact us if you weren’t expecting that."],
} as const;

export default async function AgreementPage({ params }: PageProps<"/agreement/[token]">) {
  const { token } = await params;
  const [agreement, settings] = await Promise.all([readAgreement(token), getSettings()]);
  if (!agreement) notFound();
  const [title, lede] = OPENING[agreement.status];
  const project = agreement.status === "accepted" && agreement.project_id ? await getProject(agreement.project_id) : undefined;
  const next = project && project.status !== "cancelled" ? nextPart(await getInstallments(project.id)) : undefined;

  return (
    <div className="agreement-page">
      <PageHero colour={agreement.status === "accepted" ? "blue" : "sky"} title={title} lede={lede} />
      {project && next && (
        <section className="agreement-pay">
          <h2>
            Your {next.seq === 1 ? "first" : "next"} payment is {formatMoney(next.amount_minor - next.paid_minor, settings.currency)}
          </h2>
          <p>{next.label}.</p>
          <p>
            <Link className="button" href={payPath(project.pay_token)}>
              See how to pay
            </Link>
          </p>
        </section>
      )}
      {agreement.status !== "withdrawn" && (
        <div className="agreement-sheet">
          <AgreementDocument agreement={agreement} />
          <div className="agreement-tools">
            <PrintButton />
            <p>Keep this page’s address private. Anyone who has it can read your agreement.</p>
          </div>
        </div>
      )}
      {agreement.status === "sent" ? (
        <section className="start" id="sign">
          <div>
            <h2>Sign here</h2>
            <p className="lede">Typing your full name counts as your signature.</p>
            <ContactLinks settings={settings} />
          </div>
          <ActionForm action={sign.bind(null, token)} submit="Sign the agreement" pendingLabel="Signing…">
            <label className="wide">
              Your full name
              <input name="signature_name" autoComplete="name" required minLength={3} maxLength={120} />
            </label>
            <label className="wide">
              Your address
              <input name="client_address" autoComplete="street-address" required maxLength={300} />
            </label>
            <SignaturePad name="signature_drawing" />
            <label className="wide tick">
              <input type="checkbox" name="agree" required />
              <span>
                I have read this agreement and I agree to it
                {agreement.client_business && `. I’m allowed to sign for ${agreement.client_business}`}.
              </span>
            </label>
            <p className="wide fine">We record the time, your internet address and your browser with your signature.</p>
          </ActionForm>
        </section>
      ) : (
        <section className="start agreement-questions">
          <div>
            <h2>Questions?</h2>
          </div>
          <ContactLinks settings={settings} />
        </section>
      )}
    </div>
  );
}
