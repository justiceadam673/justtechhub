import type { Metadata } from "next";
import Link from "next/link";
import { AgreementTag } from "@/components/admin/AgreementTag";
import { PageTitle } from "@/components/admin/ui";
import { getAgreements } from "@/lib/agreement-data";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { formatMoney } from "@/lib/money";
import { can } from "@/lib/teams";

export const metadata: Metadata = { title: "Agreements" };

export default async function AgreementsPage() {
  const user = await requireUser("prices");
  const [agreements, settings] = await Promise.all([getAgreements(), getSettings()]);
  const leader = can(user, "company");
  return (
    <>
      <PageTitle title="Agreements" sub="What clients have been asked to sign, and what they have signed.">
        {leader && settings.agreement_terms && (
          <Link className="button quiet" href="/admin/agreements/terms">
            Edit the terms
          </Link>
        )}
      </PageTitle>
      {!settings.agreement_terms && (
        <p className="notice">
          No agreement can go out until the terms are saved.{" "}
          {leader ? <Link href="/admin/agreements/terms">Read the draft terms</Link> : "Ask Leadership to read and save them."}
        </p>
      )}
      {agreements.length ? (
        <ul className="rows">
          {agreements.map((a) => (
            <li key={a.id}>
              <Link href={`/admin/agreements/${a.id}`}>
                <strong>{a.client_business || a.client_name}</strong>
                <span>
                  {a.title}, {formatMoney(a.price_minor, a.currency)}
                </span>
              </Link>
              <AgreementTag status={a.status} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">
          No agreements yet. {can(user, "leads") ? <Link href="/admin/leads">Open a lead to prepare one</Link> : "Sales prepares them from a lead."}
        </p>
      )}
    </>
  );
}
