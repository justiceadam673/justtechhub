import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Logo } from "@/components/Logo";
import { ContactLinks } from "@/components/site/ContactLinks";
import { PageHero } from "@/components/site/PageHero";
import { currentUser } from "@/lib/auth";
import { getInstallments, getSettings } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { getOnlinePayment, nextPart, type OnlinePayment, payMode, payPath, readPayPage, settleUnfinished } from "@/lib/paystack";
import { PAYSTACK_CURRENCIES } from "@/lib/paystack-rules";
import { can } from "@/lib/teams";
import { payOnline } from "./actions";

export const metadata: Metadata = { title: "Your payments", robots: { index: false, follow: false }, referrer: "no-referrer" };

function headline(last: OnlinePayment | undefined, amount: string, allPaid: boolean): [title: string, lede: string] {
  if (last?.test && last.status === "paid") return ["The test worked.", `Paystack confirmed a test payment of ${amount}. No money moved, so nothing below has changed.`];
  if (last?.status === "paid") return ["Paid. Thank you.", `We have your ${amount}. Paystack emails your receipt to ${last.email}.`];
  if (last?.status === "extra" || last?.status === "sorted")
    return ["We have your money.", `Your ${amount} arrived, but it doesn’t match what was left to pay. We’ll contact you about it. Please don’t pay again.`];
  if (last?.status === "failed") return ["That didn’t go through.", "Paystack says the payment failed. You can try again below, or pay another way."];
  if (last) return ["We’re waiting for Paystack.", "If you have paid, this can take a few minutes. Please don’t pay again. If you stopped before paying, you can carry on below."];
  if (allPaid) return ["Everything is paid.", "Thank you. There is nothing left to pay on this project."];
  return ["Your payments", "What each payment is for, what you have paid and what comes next."];
}

export default async function PayPage({ params, searchParams }: PageProps<"/pay/[token]">) {
  const { token } = await params;
  const project = await readPayPage(token);
  if (!project) notFound();
  const { ref } = await searchParams;
  await settleUnfinished(project.id); // so nobody is asked for money that has already arrived
  const [parts, settings, last] = await Promise.all([
    getInstallments(project.id),
    getSettings(),
    typeof ref === "string" ? getOnlinePayment(ref, project.id) : undefined,
  ]);
  const show = (minor: number) => formatMoney(minor, settings.currency);
  const cancelled = project.status === "cancelled";
  const next = cancelled ? undefined : nextPart(parts);
  const mode = PAYSTACK_CURRENCIES.includes(settings.currency) ? payMode() : "off";
  // In test mode a made-up card works, so only the people who handle money can try it.
  const user = mode === "test" ? await currentUser() : null;
  const testing = user !== null && can(user, "money");
  const online = mode === "live" || testing;
  const [title, lede] = cancelled
    ? ["This project was cancelled.", "There is nothing to pay. Contact us if you weren’t expecting that."]
    : headline(last, last ? formatMoney(last.amount_minor, last.currency) : "", !next);
  // Right after paying, the next part would look like a second bill.
  const justPaid = last !== undefined && !last.test && ["paid", "extra", "sorted"].includes(last.status);
  const left = next ? next.amount_minor - next.paid_minor : 0;

  return (
    <div className="pay-page">
      <PageHero colour={next && !justPaid ? "sky" : "blue"} title={title} lede={lede}>
        {last?.status === "pending" && (
          <p>
            <a className="button" href={`${payPath(token)}/return?reference=${encodeURIComponent(last.reference)}`}>
              Check again
            </a>
          </p>
        )}
      </PageHero>

      {next && online && !justPaid && (
        <section className="start">
          <div>
            <h2>Pay {show(left)}</h2>
            <p className="lede">{next.label}.</p>
            {testing && <p className="lede">Test mode. Only you and other staff who handle money can see this form, and no real money moves.</p>}
          </div>
          <ActionForm action={payOnline.bind(null, token, next.id)} submit={`Pay ${show(left)} online`} pendingLabel="Opening Paystack…">
            <label className="wide">
              Your email, for the receipt
              <input name="email" type="email" autoComplete="email" defaultValue={project.client_email} required maxLength={200} />
            </label>
            <p className="wide fine">You pay on Paystack’s secure page, then come back here. We never see your card details.</p>
          </ActionForm>
        </section>
      )}
      {next && settings.bank_details && !justPaid && (
        <section className="agreement-pay">
          <h2>{online ? "Or pay by bank transfer" : `Your next payment is ${show(left)}`}</h2>
          <p>{settings.bank_details}</p>
          <p>Use “{project.agreement_id ? `Agreement ${project.agreement_id}` : `Project ${project.id}`}” as the payment reference.</p>
        </section>
      )}

      <div className="agreement-sheet">
        <article className="agreement">
          <header>
            <Logo />
            <p>{project.client_name}</p>
          </header>
          <h1>{project.title}</h1>
          <table>
            <tbody>
              {parts.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.label} <small>{p.percent}%</small>
                    <br />
                    <small>
                      {p.paid_minor >= p.amount_minor
                        ? "Paid"
                        : [p.paid_minor > 0 && `${show(p.paid_minor)} paid so far`, p.due_date && `Due ${formatDate(p.due_date)}`].filter(Boolean).join(". ") ||
                          "Not due yet"}
                    </small>
                  </td>
                  <td>{show(p.amount_minor)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Paid so far</td>
                <td>{show(parts.reduce((sum, p) => sum + p.paid_minor, 0))}</td>
              </tr>
            </tfoot>
          </table>
        </article>
        <div className="agreement-tools">
          <p>Keep this page’s address private. Anyone who has it can see your payments.</p>
        </div>
      </div>

      <section className="start agreement-questions">
        <div>
          <h2>Questions?</h2>
        </div>
        <ContactLinks settings={settings} />
      </section>
    </div>
  );
}
