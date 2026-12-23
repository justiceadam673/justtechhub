import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { OptionSelect } from "@/components/admin/staff-ui";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { addDays, daysBetween, formatDate, today } from "@/lib/dates";
import { getLeave } from "@/lib/staff-data";
import { LEAVE_KINDS, LEAVE_STATUSES } from "@/lib/staff-types";
import { can, mayDecide } from "@/lib/teams";
import { cancelLeave, decideLeave, requestLeave } from "../../people-actions";

export const metadata: Metadata = { title: "Time off" };

const days = (from: string, to: string) => {
  const n = daysBetween(from, to);
  return n === 1 ? "1 day" : `${n} days`;
};

export default async function LeavePage() {
  const user = await requireUser();
  const now = today();
  const hr = can(user, "people");
  const [mine, waiting, coming] = await Promise.all([
    getLeave({ person: user.id }),
    hr ? getLeave({ waiting: true }) : [],
    getLeave({ from: now }),
  ]);
  const toDecide = waiting.filter((l) => mayDecide(user, "people", l.user_id));
  const away = coming.filter((l) => l.status === "approved" && l.starts_on <= addDays(now, 30)).reverse();
  return (
    <>
      <PageTitle title="Time off" sub="Ask for days off and see who is away." />

      {toDecide.length > 0 && (
        <>
          <h2>Waiting for your answer</h2>
          <ul className="rows">
            {toDecide.map((l) => (
              <li key={l.id}>
                <div>
                  <strong>{l.person}</strong>
                  <p>
                    {l.kind}, {formatDate(l.starts_on)} to {formatDate(l.ends_on)} ({days(l.starts_on, l.ends_on)})
                  </p>
                  {l.reason && <p>{l.reason}</p>}
                </div>
                <div className="row-actions">
                  <ActionForm action={decideLeave.bind(null, l.id, true)} submit="Approve" buttonClass="button quiet" />
                  <ActionForm action={decideLeave.bind(null, l.id, false)} submit="Decline" buttonClass="link-danger" />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="split">
        <section>
          <h2>Ask for time off</h2>
          <ActionForm action={requestLeave} submit="Send for approval" className="card" resetOnSuccess>
            <div className="fields">
              <Field label="First day">
                <input name="starts_on" type="date" required />
              </Field>
              <Field label="Last day">
                <input name="ends_on" type="date" required />
              </Field>
              <Field label="Kind" wide>
                <OptionSelect name="kind" options={LEAVE_KINDS} />
              </Field>
              <Field label="Anything to add" hint="Only you and the People team see this." wide>
                <textarea name="reason" rows={2} maxLength={1000} />
              </Field>
            </div>
          </ActionForm>
        </section>
        <section>
          <h2>Away in the next 30 days</h2>
          {away.length ? (
            <ul className="rows">
              {away.map((l) => (
                <li key={l.id}>
                  <strong>{l.person}</strong>
                  <span className="count">
                    {formatDate(l.starts_on)} to {formatDate(l.ends_on)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">Nobody is away.</p>
          )}
        </section>
      </div>

      <h2>Your time off</h2>
      {mine.length ? (
        <ul className="rows">
          {mine.map((l) => (
            <li key={l.id}>
              <span>
                {l.kind}, {formatDate(l.starts_on)} to {formatDate(l.ends_on)} ({days(l.starts_on, l.ends_on)})
              </span>
              <div className="row-actions">
                <span className={`tag tag-${l.status}`}>{LEAVE_STATUSES[l.status]}</span>
                {(l.status === "submitted" || (l.status === "approved" && l.starts_on > now)) && (
                  <ActionForm action={cancelLeave.bind(null, l.id)} submit="Cancel" pendingLabel="Cancelling…" buttonClass="link-danger" />
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">You haven’t asked for any yet.</p>
      )}
    </>
  );
}
