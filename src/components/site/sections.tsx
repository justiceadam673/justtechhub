import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { sendEnquiry, sendMessage } from "@/app/(site)/actions";
import { type Content, type Topic, TOPIC_IDS, TOPICS } from "@/lib/content-kinds";
import { formatDate } from "@/lib/dates";
import { formatMoney, inDollars } from "@/lib/money";
import type { Package, Settings } from "@/lib/types";

export function Packages({ packages, settings }: { packages: Package[]; settings: Pick<Settings, "currency" | "usd_rate"> }) {
  const { currency } = settings;
  return (
    <ul className="package-list">
      {packages.map((p) => (
        <li key={p.id}>
          <h3>{p.name}</h3>
          <div className="package-about">
            <p>{p.tagline}</p>
            <ul>
              {p.features
                .split("\n")
                .filter(Boolean)
                .map((f) => (
                  <li key={f}>{f}</li>
                ))}
            </ul>
          </div>
          <div className="package-price">
            {p.is_placeholder && <span className="placeholder">Placeholder</span>}
            <strong>
              {p.price_minor == null ? "Price on request" : `${p.price_from ? "From " : ""}${formatMoney(p.price_minor, currency)}`}
            </strong>
            {p.price_minor != null && inDollars(p.price_minor, settings) && <span>About {inDollars(p.price_minor, settings)}</span>}
            {p.delivery && <span>{p.delivery}</span>}
            <Link className="button" href={`/apply?package=${p.id}`}>
              Plan this project
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Reviews({ reviews }: { reviews: Content[] }) {
  if (!reviews.length) return null;
  return (
    <section className="reviews">
      <h2>What clients say</h2>
      <ul>
        {reviews.map((r) => (
          <li key={r.id}>
            <blockquote>{r.body}</blockquote>
            <p>
              <strong>{r.link ? <a href={r.link}>{r.title}</a> : r.title}</strong>
              {r.detail && <span>{r.detail}</span>}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Questions({ items }: { items: Content[] }) {
  return (
    <div className="questions">
      {items.map((q) => (
        <details key={q.id}>
          <summary>{q.title}</summary>
          <p>{q.body}</p>
        </details>
      ))}
    </div>
  );
}

export function PostList({ posts }: { posts: Content[] }) {
  return (
    <ul className="post-list">
      {posts.map((p) => (
        <li key={p.id}>
          <Link href={`/insights/${p.slug}`}>
            <h3>{p.title}</h3>
            <p>{p.detail}</p>
            <span>
              {p.kind === "news" ? "News" : "Guide"}
              {p.published_on && `, ${formatDate(p.published_on)}`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The last thing on most pages: one way to start. */
export function Invite({ title, action = "Tell us your problem", href = "/contact" }: { title: string; action?: string; href?: string }) {
  return (
    <section className="invite">
      <h2>{title}</h2>
      <Link className="button" href={href}>
        {action}
      </Link>
    </section>
  );
}

export function Trap() {
  return (
    <label className="trap" aria-hidden="true">
      Website
      <input name="website" tabIndex={-1} autoComplete="off" />
    </label>
  );
}

export function Reach() {
  return (
    <>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" maxLength={200} />
      </label>
      <label>
        Phone or WhatsApp
        <input name="phone" type="tel" autoComplete="tel" maxLength={40} />
      </label>
    </>
  );
}

export function EnquiryForm({ packages, chosen, problem }: { packages: Package[]; chosen?: number; problem?: string }) {
  return (
    <ActionForm action={sendEnquiry} submit="Send it to us" pendingLabel="Sending…" resetOnSuccess>
      <label className="wide">
        The problem
        <textarea name="problem" rows={5} required minLength={10} maxLength={4000} key={problem} defaultValue={problem} />
      </label>
      <label>
        Your name
        <input name="name" autoComplete="name" required maxLength={120} />
      </label>
      <label>
        Business <small>optional</small>
        <input name="business" autoComplete="organization" maxLength={160} />
      </label>
      <Reach />
      <label className="wide">
        Package
        <select name="package_id" key={chosen ?? 0} defaultValue={chosen ?? ""}>
          <option value="">Not sure yet</option>
          {packages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <Trap />
      <p className="wide fine">
        We use these details only to reply to you about your project. <Link href="/privacy">Privacy</Link>
      </p>
    </ActionForm>
  );
}

export function MessageForm({ topic, label = "Your message" }: { topic?: Topic; label?: string }) {
  return (
    <ActionForm action={sendMessage} submit="Send message" pendingLabel="Sending…" resetOnSuccess>
      {topic ? (
        <input type="hidden" name="topic" value={topic} />
      ) : (
        <label className="wide">
          What is it about?
          <select name="topic" defaultValue="project">
            {TOPIC_IDS.map((id) => (
              <option key={id} value={id}>
                {TOPICS[id]}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="wide">
        {label}
        <textarea name="body" rows={5} required minLength={10} maxLength={4000} />
      </label>
      <label className="wide">
        Your name
        <input name="name" autoComplete="name" required maxLength={120} />
      </label>
      <Reach />
      <Trap />
    </ActionForm>
  );
}
