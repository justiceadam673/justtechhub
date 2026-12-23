import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { TOPICS } from "@/lib/content-kinds";
import { formatDateTime } from "@/lib/dates";
import { getMessages, getSubscribers } from "@/lib/site-content";
import { deleteMessage, removeSubscriber, setHandled } from "../../website-actions";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage() {
  await requireUser("support", "leads", "people");
  const [messages, subscribers] = await Promise.all([getMessages(), getSubscribers()]);
  return (
    <>
      <PageTitle title="Messages" sub="Everything sent through the website except project enquiries, which go to Leads." />
      {!messages.length && <p className="empty">No messages yet.</p>}
      {messages.map((m) => (
        <details className="card package-edit" key={m.id} open={!m.handled}>
          <summary>
            <strong>{m.name}</strong>
            <span>{TOPICS[m.topic]}</span>
            <span>{formatDateTime(m.created_at)}</span>
            {m.handled && <span className="tag tag-paid">Dealt with</span>}
          </summary>
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.body}</p>
          <p style={{ margin: "16px 0", overflowWrap: "anywhere" }}>
            {m.email && <a href={`mailto:${m.email}`}>{m.email}</a>}
            {m.email && m.phone && " · "}
            {m.phone && <a href={`tel:${m.phone.replace(/[^\d+]/g, "")}`}>{m.phone}</a>}
          </p>
          <div className="page-actions">
            <form action={setHandled.bind(null, m.id, !m.handled)}>
              <button className="button quiet">{m.handled ? "Mark as not dealt with" : "Mark as dealt with"}</button>
            </form>
            <ActionForm
              action={deleteMessage.bind(null, m.id)}
              submit="Delete"
              pendingLabel="Deleting…"
              buttonClass="link-danger"
              confirm={`Delete the message from ${m.name}? This can’t be undone.`}
            />
          </div>
        </details>
      ))}

      <h2>People who want new guides</h2>
      {subscribers.length ? (
        <div className="card">
          <Field label={`${subscribers.length} on the list`} hint="Copy these into the Bcc line of an email, so people can’t see each other’s addresses.">
            <textarea readOnly rows={4} value={subscribers.map((s) => s.email).join(", ")} />
          </Field>
          <ActionForm action={removeSubscriber} submit="Take off the list" resetOnSuccess>
            <Field label="Someone asked to be removed?">
              <input name="email" type="email" required placeholder="Their email" />
            </Field>
          </ActionForm>
        </div>
      ) : (
        <p className="empty">Nobody has joined yet. The form is at the bottom of every page.</p>
      )}
    </>
  );
}
