"use client";

import Link from "next/link";
import { createContext, useContext, useRef, useState, useTransition } from "react";
import { noteOutreach, type OutreachTarget, sendSalesEmail } from "@/app/admin/outreach-actions";
import type { ActionResult } from "@/components/ActionForm";
import { formatDate } from "@/lib/dates";
import { whatsappNumber } from "@/lib/outreach";
import { type Channel, CHANNELS, draftMessage, gmailLink, type Kit, mailLink, offerEnds, offerLine, type Recipient, templatesFor, whatsappLink, writeMessage } from "@/lib/sales-message";

const KitContext = createContext<Kit | null>(null);

/** Holds the wording once for a whole list of businesses. */
export function SalesKit({ kit, children }: { kit: Kit; children: React.ReactNode }) {
  return <KitContext value={kit}>{children}</KitContext>;
}

interface Contact extends Recipient {
  phone: string;
  email: string;
}

/** The message to one business, to read, change and send. Emails go out from here once a Gmail account is connected. */
export function SalesMessage({ to, target, opened }: { to: Contact; target: OutreachTarget; opened: Channel[] }) {
  const kit = useContext(KitContext)!;
  const number = whatsappNumber(to.phone);
  const ways = (Object.keys(CHANNELS) as Channel[]).filter((c) => (c === "whatsapp" ? number : to.email));
  // The number on a tender is mostly an office phone, so the email comes first there.
  const first = to.gig?.kind === "tender" ? ways.toReversed() : ways;
  const [channel, setChannel] = useState<Channel>(first.find((c) => !opened.includes(c)) ?? first[0]);
  const [texts, setTexts] = useState(() => ({
    whatsapp: draftMessage("whatsapp", to, kit),
    email: draftMessage("email", to, kit),
  }));
  const [subject, setSubject] = useState(() => writeMessage(templatesFor(to, kit).subject, to, kit));
  const [result, setResult] = useState<ActionResult>(null);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();
  if (!ways.length) return <p>There is no email address or WhatsApp number to write to.</p>;

  const text = texts[channel];
  const note = () =>
    start(async () => {
      const answer = await noteOutreach(target, channel).catch(() => ({ error: "The message opened, but it couldn’t be noted in Leads." }));
      setResult(answer);
    });
  const send = () =>
    start(async () => {
      const answer = await sendSalesEmail(target, { to: to.email, subject, text }).catch(() => ({
        error: "Something went wrong. Look in Gmail’s Sent folder before you try again.",
      }));
      setResult(answer);
      setSent(Boolean(answer && "ok" in answer));
    });
  const sendsHere = channel === "email" && kit.mailbox;
  const open = { target: "_blank", rel: "noreferrer", onClick: note };

  return (
    <div className="sales-message">
      {ways.length > 1 && (
        <div className="sales-ways" role="group" aria-label="Send by">
          {ways.map((c) => (
            <button key={c} type="button" className="button quiet" aria-pressed={c === channel} disabled={pending}
              onClick={() => {
                setChannel(c);
                setResult(null);
              }}>
              {CHANNELS[c]}
              {opened.includes(c) && " (written)"}
            </button>
          ))}
        </div>
      )}
      {channel === "email" && (
        <label className="field">
          <span>Subject</span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} />
        </label>
      )}
      <label className="field">
        <span>Message to {channel === "whatsapp" ? to.phone : to.email}</span>
        <textarea rows={channel === "whatsapp" ? 14 : 18} value={text} onChange={(e) => setTexts({ ...texts, [channel]: e.target.value })} />
      </label>
      <div className="sales-send">
        {channel === "whatsapp" ? (
          <a className="button" href={whatsappLink(number!, text)} {...open}>
            Open in WhatsApp
          </a>
        ) : (
          <>
            {kit.mailbox && (
              <button type="button" className="button" disabled={pending || sent} onClick={send}>
                {pending ? "Sending…" : sent ? "Sent" : "Send email"}
              </button>
            )}
            <a className={kit.mailbox ? "button quiet" : "button"} href={gmailLink(to.email, subject, text)} {...open}>
              Open in Gmail
            </a>
            {!kit.mailbox && (
              <a className="button quiet" href={mailLink(to.email, subject, text)} onClick={note}>
                Another email app
              </a>
            )}
          </>
        )}
        <p role="status" className={result?.error ? "form-error" : "form-ok"}>
          {pending ? (sendsHere ? "" : "Saving…") : (result?.error ?? result?.ok)}
        </p>
      </div>
      <small>
        {sendsHere
          ? `“Send email” sends it at once from ${kit.mailbox}. Replies arrive in that inbox.`
          : "It opens ready to go. Nothing is sent until you press send there."}
      </small>
    </div>
  );
}

/** A button in a list that opens the message on top of the page. */
export function SalesButton(props: React.ComponentProps<typeof SalesMessage>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState(false);
  return (
    <>
      <button
        type="button"
        className={props.opened.length ? "button quiet" : "button"}
        onClick={() => {
          setShown(true);
          dialog.current?.showModal();
        }}
      >
        {props.opened.length ? "Write again" : "Write to them"}
      </button>
      <dialog ref={dialog} className="sales-dialog" aria-label={`Message to ${props.to.business}`} onClose={() => setShown(false)}>
        {shown && (
          <>
            <header>
              <h2>{props.to.business}</h2>
              <button type="button" className="button quiet" onClick={() => dialog.current?.close()}>
                Close
              </button>
            </header>
            <SalesMessage {...props} />
          </>
        )}
      </dialog>
    </>
  );
}

/** `ownWording` is for messages whose wording Leadership can change on that page. */
export function OfferNotice({ kit, firstWritten = null, mayChange, ownWording = true }: { kit: Kit; firstWritten?: string | null; mayChange: boolean; ownWording?: boolean }) {
  const line = offerLine(kit.offer, kit.today, firstWritten);
  if (!line && kit.offer.percent > 0)
    return <p className="notice">Their early discount ended on {formatDate(offerEnds(kit.offer, kit.today, firstWritten))}, so the message leaves it out.</p>;
  return (
    <p className={line ? "find-note" : "notice"}>
      <span>{line ? `In your messages: ${line}` : "Your messages don’t mention a discount, because none is set."}</span>{" "}
      {mayChange && <Link href="/admin/find/message">{!line ? "Set the discount" : ownWording ? "Change the discount or the wording" : "Change the discount"}</Link>}
    </p>
  );
}
