import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { AutoSelect } from "@/components/admin/AutoSelect";
import { OptionSelect } from "@/components/admin/staff-ui";
import { Field, PageTitle, PersonSelect } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { formatDate, today } from "@/lib/dates";
import { getMarketing, getPeople } from "@/lib/staff-data";
import { CHANNELS, MARKETING_STATUSES, type MarketingItem, type Person } from "@/lib/staff-types";
import { deleteMarketing, saveMarketing, setMarketingStatus } from "../../work-actions";

export const metadata: Metadata = { title: "Marketing" };

function ItemForm({ item, people, me }: { item?: MarketingItem; people: Person[]; me: number }) {
  return (
    <ActionForm action={saveMarketing.bind(null, item?.id ?? null)} submit={item ? "Save" : "Add to the plan"} resetOnSuccess={!item}>
      <div className="fields">
        <Field label="Title">
          <input name="title" defaultValue={item?.title} required maxLength={200} />
        </Field>
        <Field label="Where it goes">
          <OptionSelect name="channel" options={CHANNELS} value={item?.channel} />
        </Field>
        <Field label="Publish on">
          <input name="publish_on" type="date" defaultValue={item?.publish_on ?? ""} />
        </Field>
        <Field label="Who makes it">
          <PersonSelect name="owner_id" people={people} value={item ? item.owner_id : me} />
        </Field>
        <Field label="Link" wide>
          <input name="link" type="url" defaultValue={item?.link} placeholder="https://" maxLength={500} />
        </Field>
        <Field label="Words and ideas" wide>
          <textarea name="details" rows={4} defaultValue={item?.details} maxLength={8000} />
        </Field>
      </div>
    </ActionForm>
  );
}

export default async function MarketingPage() {
  const user = await requireUser("marketing");
  const [items, people] = await Promise.all([getMarketing(), getPeople()]);
  const now = today();
  return (
    <>
      <PageTitle title="Marketing" sub="Everything you plan to publish, and how far along it is." />
      <details className="card package-edit" open={!items.length}>
        <summary>
          <strong>Add to the plan</strong>
        </summary>
        <ItemForm people={people} me={user.id} />
      </details>
      {Object.entries(MARKETING_STATUSES).map(([status, label]) => {
        const here = items.filter((i) => i.status === status);
        if (!here.length) return null;
        return (
          <section key={status}>
            <h2>
              {label} ({here.length})
            </h2>
            {here.map((i) => (
              <div className="plan-item" key={i.id}>
                <details className="card package-edit">
                  <summary>
                    <strong>{i.title}</strong>
                    <span>{i.channel}</span>
                    {i.publish_on && (
                      <span className={`tag tag-${status !== "published" && i.publish_on < now ? "overdue" : "upcoming"}`}>{formatDate(i.publish_on)}</span>
                    )}
                    {i.owner && <span className="by">{i.owner}</span>}
                  </summary>
                  <ItemForm item={i} people={people} me={user.id} />
                  <ActionForm
                    action={deleteMarketing.bind(null, i.id)}
                    submit="Delete"
                    pendingLabel="Deleting…"
                    buttonClass="link-danger"
                    confirm={`Delete “${i.title}”? This can’t be undone.`}
                  />
                </details>
                <AutoSelect action={setMarketingStatus.bind(null, i.id)} value={i.status} options={MARKETING_STATUSES} label={`Status of ${i.title}`} />
              </div>
            ))}
          </section>
        );
      })}
    </>
  );
}
