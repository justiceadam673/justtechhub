import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/ActionForm";
import { SalesButton, SalesKit } from "@/components/admin/SalesMessage";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser, type User } from "@/lib/auth";
import { formatDate, today } from "@/lib/dates";
import { findGigs } from "@/lib/gig-data";
import { chooseGigs, GIG_KINDS, GIG_SOURCES, type GigKind, type GigQuestion, JOB_SITES, POST_NETWORKS, postSearch } from "@/lib/gigs";
import { whatsappNumber } from "@/lib/outreach";
import { getKit, getWritten, stoppedContacts } from "@/lib/outreach-data";
import { savedRefs } from "@/lib/prospects";
import { contactKeys } from "@/lib/sales-message";
import { saveGig, savePastedGig } from "../../outreach-actions";
import { GigTabs } from "./GigTabs";

export const metadata: Metadata = { title: "Find gigs" };
export const maxDuration = 60;

const PER_PAGE = 50;
const CONTACT_LABELS: Record<GigQuestion["contact"], string> = { any: "Email or phone", email: "Email", whatsapp: "WhatsApp number" };

function linkTo(q: GigQuestion, page: number) {
  const query = new URLSearchParams({ contact: q.contact, page: String(page) });
  if (q.kind) query.set("kind", q.kind);
  if (q.word) query.set("word", q.word);
  return `/admin/gigs?${query}`;
}

async function Results({ question, page, user }: { question: GigQuestion; page: number; user: User }) {
  const { gigs, failed } = await findGigs();
  const found = chooseGigs(gigs, question, today());
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE));
  const current = Math.min(page, pages);
  const list = found.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const keysOf = (g: (typeof list)[number]) => contactKeys({ map_ref: g.ref, phone: g.phone, email: g.email });
  const [saved, kit, stopped] = await Promise.all([savedRefs(), getKit(user), stoppedContacts(list.flatMap(keysOf))]);
  const written = await getWritten(list.flatMap((g) => saved.get(g.ref) ?? []));

  return (
    <>
      {failed.length > 0 && <p className="notice">{failed.join(" and ")} didn’t answer just now, so newer posts from there may be missing. Try again in a few minutes.</p>}
      <h2>
        {found.length.toLocaleString("en")} {found.length === 1 ? "post" : "posts"} you can answer
      </h2>
      <p className="find-note">
        <span>
          From{" "}
          {Object.values(GIG_SOURCES).map((s, i) => (
            <span key={s.name}>
              {i > 0 && ", "}
              <a href={s.site} target="_blank" rel="noreferrer">
                {s.name}
              </a>
            </span>
          ))}
          . Checked again every 6 hours. Read the whole post before you answer it.
        </span>
      </p>
      {list.length ? (
        <SalesKit kit={kit}>
          <div className="sheet">
            <table>
              <thead>
                <tr>
                  <th>Work</th>
                  <th>Posted</th>
                  <th>Contact</th>
                  <th>Message</th>
                </tr>
              </thead>
              <tbody>
                {list.map((g) => {
                  const lead = saved.get(g.ref);
                  const before = lead ? written.get(lead) : undefined;
                  const whatsapp = whatsappNumber(g.phone);
                  return (
                    <tr key={g.ref}>
                      <td className="gig-work">
                        <a href={g.link} target="_blank" rel="noreferrer">
                          {g.title}
                        </a>
                        <small>{[g.who, g.place].filter(Boolean).join(", ")}</small>
                        <details>
                          <summary>Read the post</summary>
                          <p>{g.text}</p>
                        </details>
                      </td>
                      <td>
                        <span className="tag">{GIG_KINDS[g.kind]}</span>
                        <small>{g.posted && formatDate(g.posted)}</small>
                        {g.closes && <small>Closes {formatDate(g.closes)}</small>}
                      </td>
                      <td className="find-links find-contact">
                        {g.email && <a href={`mailto:${g.email}`}>{g.email}</a>}
                        {g.phone && <a href={`tel:${g.phone.replace(/[^\d+]/g, "")}`}>{g.phone}</a>}
                      </td>
                      <td>
                        <div className="sales-lead">
                          {keysOf(g).some((key) => stopped.has(key)) ? (
                            <span className="tag tag-overdue">Asked us to stop</span>
                          ) : (
                            (whatsapp || g.email) && (
                              <SalesButton
                                to={{ business: g.who || g.title, kind: null, hasWebsite: true, firstWritten: before?.first ?? null, phone: g.phone, email: g.email, gig: { title: g.title, kind: g.kind } }}
                                target={{ gig: g.ref }}
                                opened={before?.channels ?? []}
                              />
                            )
                          )}
                          {lead ? (
                            <Link href={`/admin/leads/${lead}`}>Open lead</Link>
                          ) : (
                            <ActionForm action={saveGig.bind(null, g.ref)} submit="Save as lead" buttonClass="button quiet" />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SalesKit>
      ) : (
        <p className="empty">No open post fits. Try fewer words or another kind of work.</p>
      )}
      {pages > 1 && (
        <nav className="find-note find-pages" aria-label="More posts">
          {current > 1 && <Link href={linkTo(question, current - 1)}>Previous {PER_PAGE}</Link>}
          <span>
            Page {current} of {pages}
          </span>
          {current < pages && <Link href={linkTo(question, current + 1)}>Next {PER_PAGE}</Link>}
        </nav>
      )}
    </>
  );
}

export default async function GigsPage({ searchParams }: PageProps<"/admin/gigs">) {
  const user = await requireUser("leads");
  const query = await searchParams;
  const text = (name: string) => (typeof query[name] === "string" ? query[name].trim().slice(0, 80) : "");
  const question: GigQuestion = {
    kind: (Object.keys(GIG_KINDS) as GigKind[]).find((k) => k === text("kind")) ?? null,
    contact: (Object.keys(CONTACT_LABELS) as GigQuestion["contact"][]).find((c) => c === text("contact")) ?? "any",
    word: text("word"),
  };
  const place = text("place") || "Nigeria";
  const page = Math.max(1, Math.min(1000, Math.floor(Number(text("page"))) || 1));

  return (
    <>
      <PageTitle title="Find gigs" sub="People and organisations that have put up work for programmers, with a way to reach them." />
      <GigTabs here="/admin/gigs" />
      <form action="/admin/gigs" className="card find-form">
        <Field label="Kind of work">
          <select name="kind" defaultValue={question.kind ?? ""}>
            <option value="">Every kind</option>
            {Object.entries(GIG_KINDS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Word or country (optional)">
          <input name="word" defaultValue={question.word} placeholder="mobile app" maxLength={80} />
        </Field>
        <Field label="Must have">
          <select name="contact" defaultValue={question.contact}>
            {Object.entries(CONTACT_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <button className="button">Search</button>
      </form>
      <Suspense key={JSON.stringify([question, page])} fallback={<p className="empty">Collecting posts. This can take up to half a minute.</p>}>
        <Results question={question} page={page} user={user} />
      </Suspense>
      <div className="gig-more">
        <section className="card find-social">
          <h2>Look on social media too</h2>
          <p>Each button opens a Google search of posts from the last month where someone in {place} needs a programmer or a website.</p>
          <div>
            {POST_NETWORKS.map((network) => (
              <a key={network} className="button quiet" href={postSearch(network, place)} target="_blank" rel="noreferrer">
                {network}
              </a>
            ))}
          </div>
          <p className="gig-sites">
            Many small jobs are on{" "}
            {Object.entries(JOB_SITES).map(([name, link], i) => (
              <span key={name}>
                {i > 0 && " and "}
                <a href={link} target="_blank" rel="noreferrer">
                  {name}
                </a>
              </span>
            ))}
            . Those sites want you to answer inside them, so they aren’t in the list above.
          </p>
          <form action="/admin/gigs" className="gig-place">
            <Field label="Look in another place">
              <input name="place" defaultValue={place} maxLength={80} />
            </Field>
            <button className="button quiet">Change place</button>
          </form>
        </section>
        <section className="card find-social">
          <h2>Found a post? Paste it here</h2>
          <p>It’s saved as a lead with a WhatsApp or email message ready to send.</p>
          <ActionForm action={savePastedGig} submit="Save and write to them">
            <div className="fields">
              <Field label="The post" wide>
                <textarea name="text" rows={4} required maxLength={3500} placeholder="I need a developer to build… Call 0803…" />
              </Field>
              <Field label="Who posted it (optional)">
                <input name="who" maxLength={200} />
              </Field>
              <Field label="Their email or number" hint="Only if the post doesn’t show it.">
                <input name="contact" maxLength={200} />
              </Field>
              <Field label="Link to the post (optional)" wide>
                <input name="link" type="url" maxLength={500} placeholder="https://" />
              </Field>
            </div>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
