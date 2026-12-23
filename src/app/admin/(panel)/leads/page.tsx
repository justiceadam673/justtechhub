import type { Metadata } from "next";
import Link from "next/link";
import { AutoSelect } from "@/components/admin/AutoSelect";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getLeads, getSettings } from "@/lib/data";
import { formatDate, today } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { STAGES, STAGE_LABEL } from "@/lib/types";
import { setStage } from "../../actions";

export const metadata: Metadata = { title: "Leads" };

export default async function LeadsPage() {
  await requireUser("leads");
  const [leads, { currency }] = await Promise.all([getLeads(), getSettings()]);
  const now = today();
  return (
    <>
      <PageTitle title="Leads" sub="Everyone who might become a client. Website enquiries arrive here on their own.">
        <Link className="button" href="/admin/leads/new">
          Add a lead
        </Link>
      </PageTitle>
      <div className="board">
        {STAGES.map((stage) => {
          const here = leads.filter((l) => l.stage === stage);
          const value = here.reduce((a, l) => a + (l.value_minor ?? 0), 0);
          return (
            <section key={stage} aria-label={STAGE_LABEL[stage]}>
              <h2>
                {STAGE_LABEL[stage]} <span>{here.length}</span>
              </h2>
              {value > 0 && <p className="board-value">{formatMoney(value, currency)}</p>}
              <ul>
                {here.map((l) => (
                  <li key={l.id}>
                    <Link href={`/admin/leads/${l.id}`}>
                      <strong>{l.name}</strong>
                      {l.business && <span>{l.business}</span>}
                      {l.problem && <p>{l.problem}</p>}
                    </Link>
                    {l.owner && <span className="by">{l.owner}</span>}
                    {l.next_follow_up && (
                      <span className={l.next_follow_up < now ? "tag tag-overdue" : "tag tag-upcoming"}>
                        Follow up {formatDate(l.next_follow_up)}
                      </span>
                    )}
                    <AutoSelect action={setStage.bind(null, l.id)} value={l.stage} options={STAGE_LABEL} label={`Stage for ${l.name}`} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
