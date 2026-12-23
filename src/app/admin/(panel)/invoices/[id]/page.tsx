import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/Logo";
import { PrintButton } from "@/components/admin/PrintButton";
import { requireUser } from "@/lib/auth";
import { getClient, getInstallment, getProject, getSettings } from "@/lib/data";
import { formatDate, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { payMode, payPath } from "@/lib/paystack";
import { SITE_URL } from "@/lib/site-url";
import { can } from "@/lib/teams";

export const metadata: Metadata = { title: "Invoice" };

/** One page for each part of the payment plan. It becomes a receipt once that part is paid. */
export default async function InvoicePage({ params }: PageProps<"/admin/invoices/[id]">) {
  const user = await requireUser("prices");
  const id = Number((await params).id);
  const part = Number.isInteger(id) ? await getInstallment(id) : undefined;
  const project = part && (await getProject(part.project_id));
  if (!part || !project) notFound();
  const [client, s] = await Promise.all([getClient(project.client_id), getSettings()]);
  const money = (n: number) => formatMoney(n, s.currency);
  const left = part.amount_minor - part.paid_minor;
  const paid = left <= 0;
  const online = payMode() === "live";
  return (
    <>
      <div className="invoice-tools">
        <Link href={`/admin/projects/${project.id}`}>Back to {project.title}</Link>
        <PrintButton />
      </div>
      {!s.bank_details && !online && !paid && (
        <p className="notice invoice-tools">
          This invoice doesn’t say where to pay.{" "}
          {can(user, "company") ? <Link href="/admin/settings">Add your bank details in Settings</Link> : "Ask Leadership to add the bank details in Settings."}
        </p>
      )}
      <article className="card invoice">
        <header>
          <Logo />
          <div>
            <h1>{paid ? "Receipt" : "Invoice"}</h1>
            <p>
              Number {project.id}-{part.seq}
            </p>
            <p>{formatDate(today())}</p>
          </div>
        </header>
        <div className="invoice-parties">
          <div>
            <h2>From</h2>
            <p>{[s.company_name, s.email, s.phone].filter(Boolean).join("\n")}</p>
          </div>
          <div>
            <h2>To</h2>
            <p>{[client!.business, client!.name, client!.email, client!.phone].filter((v, i, all) => v && all.indexOf(v) === i).join("\n")}</p>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>For</th>
              <th className="number">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <strong>{project.title}</strong>
                <small>
                  {part.percent}% of {money(project.price_minor)}. {part.label}.
                </small>
              </td>
              <td className="number">{money(part.amount_minor)}</td>
            </tr>
            {part.paid_minor > 0 && (
              <tr>
                <td>Paid so far</td>
                <td className="number">{money(part.paid_minor)}</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td>
                {paid ? "Paid in full" : "To pay"}
                {!paid && part.due_date && <small>Due {formatDate(part.due_date)}</small>}
              </td>
              <td className="number">{money(paid ? part.paid_minor : left)}</td>
            </tr>
          </tfoot>
        </table>
        {!paid && (s.bank_details || online) && (
          <div>
            <h2>How to pay</h2>
            {online && <p>Online: {SITE_URL + payPath(project.pay_token)}</p>}
            {s.bank_details && <p>{s.bank_details}</p>}
          </div>
        )}
      </article>
    </>
  );
}
