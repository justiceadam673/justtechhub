import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/ActionForm";
import { OfferNotice, SalesButton, SalesKit } from "@/components/admin/SalesMessage";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser, type User } from "@/lib/auth";
import { countriesIn, COUNTRY_CODES, countryName, regionName } from "@/lib/countries";
import { KINDS, type KindId } from "@/lib/map-data";
import { whatsappNumber } from "@/lib/outreach";
import { getKit, getWritten, stoppedContacts, writtenToday } from "@/lib/outreach-data";
import { findBusinesses, type Question, savedRefs } from "@/lib/prospects";
import { contactKeys, DAILY_ADVICE } from "@/lib/sales-message";
import { FAULTS, worstFirst } from "@/lib/site-check";
import { checkSites } from "@/lib/site-check-data";
import { can } from "@/lib/teams";
import { saveProspect } from "../../../actions";
import { GigTabs } from "../GigTabs";

export const metadata: Metadata = { title: "Websites to improve" };
export const maxDuration = 60;

/** How many websites are looked at for one page. */
const PER_PAGE = 60;
/** When to stop starting new visits, so the page is ready inside the 60 seconds it may take. */
const CHECK_UNTIL_SECONDS = 45;

function linkTo(q: Question, page: number, step = q.step) {
  const query = new URLSearchParams({ country: q.region, page: String(page), step: String(step + 1) });
  if (q.place) query.set("place", q.place);
  if (q.kind) query.set("kind", q.kind);
  return `/admin/gigs/sites?${query}`;
}

async function Results({ question, page, user, until }: { question: Question; page: number; user: User; until: number }) {
  const search = await findBusinesses(question).catch((error) => {
    console.error("Map search failed", error);
    return "failed" as const;
  });
  if (search === "failed") return <p className="notice">The map didn’t answer. Wait a minute and search again.</p>;
  if (!search)
    return (
      <p className="empty">
        No place called {question.place} in {regionName(question.region)}. Check the spelling, or try the nearest town.
      </p>
    );

  const pages = Math.max(1, Math.ceil(search.businesses.length / PER_PAGE));
  const current = Math.min(page, pages);
  const looked = search.businesses.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const checks = await checkSites(
    looked.map((b) => b.website),
    until,
  );
  const list = looked
    .flatMap((b) => {
      const faults = checks.get(b.website);
      return faults?.length ? [{ ...b, faults }] : [];
    })
    .sort((a, b) => worstFirst(a.faults, b.faults));
  const unsure = looked.filter((b) => checks.get(b.website) === null).length;
  const late = looked.filter((b) => !checks.has(b.website)).length;

  const saved = await savedRefs();
  const keysOf = (b: (typeof list)[number]) => contactKeys({ map_ref: b.ref, phone: b.phone, email: b.email });
  const [kit, stopped, written, writtenCount] = await Promise.all([
    getKit(user),
    stoppedContacts(list.flatMap(keysOf)),
    getWritten(list.flatMap((b) => saved.get(b.ref) ?? [])),
    writtenToday(user.id),
  ]);
  const further = search.step + 1 < search.steps && linkTo(question, 1, search.step + 1);

  return (
    <>
      <h2>
        {list.length} of {looked.length} websites could be better in {search.label.replace(/^All/, "all")}
      </h2>
      <p className="find-note">
        <span>
          {search.count.toLocaleString("en")} businesses here have a website and a phone number or email.
          {unsure > 0 && ` ${unsure} on this page couldn’t be judged, because they were slow or keep robots out.`}
          {search.steps > 1 && ` This is step ${search.step + 1} of ${search.steps} for this area.`}
        </span>
        <span>
          Business data from{" "}
          <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">
            Overture Maps
          </a>
        </span>
      </p>
      {late > 0 && (
        <p className="notice">
          {late} websites weren’t reached in time. <a href={linkTo(question, current)}>Check the rest</a>
        </p>
      )}
      {list.length > 0 && <OfferNotice kit={kit} mayChange={can(user, "company")} ownWording={false} />}
      {writtenCount >= DAILY_ADVICE && (
        <p className="notice">
          You’ve written to {writtenCount} businesses today. Stop here until tomorrow. Many messages to people who don’t know you can get your WhatsApp number or email
          account blocked.
        </p>
      )}
      {list.length ? (
        <SalesKit kit={kit}>
          <div className="sheet">
            <table>
              <thead>
                <tr>
                  <th>Business</th>
                  <th>What could be better</th>
                  <th>Contact</th>
                  <th>Message</th>
                </tr>
              </thead>
              <tbody>
                {list.map((b) => {
                  const lead = saved.get(b.ref);
                  const before = lead ? written.get(lead) : undefined;
                  const whatsapp = whatsappNumber(b.phone);
                  return (
                    <tr key={b.ref}>
                      <td>
                        {b.name}
                        <small>{[b.kind, b.address].filter(Boolean).join(", ")}</small>
                        <a className="gig-site" href={b.website} target="_blank" rel="noreferrer">
                          Open the website
                        </a>
                      </td>
                      <td>
                        <ul className="gig-faults">
                          {b.faults.map((f) => (
                            <li key={f} className="tag tag-due">
                              {FAULTS[f].short}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="find-links">
                        {b.phone && <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`}>{b.phone}</a>}
                        {b.email && <a href={`mailto:${b.email}`}>{b.email}</a>}
                      </td>
                      <td>
                        <div className="sales-lead">
                          {keysOf(b).some((key) => stopped.has(key)) ? (
                            <span className="tag tag-overdue">Asked us to stop</span>
                          ) : (
                            (whatsapp || b.email) && (
                              <SalesButton
                                to={{ business: b.name, kind: b.group, hasWebsite: true, firstWritten: before?.first ?? null, phone: b.phone, email: b.email, faults: b.faults }}
                                target={{ search: search.key, ref: b.ref }}
                                opened={before?.channels ?? []}
                              />
                            )
                          )}
                          {lead ? (
                            <Link href={`/admin/leads/${lead}`}>Open lead</Link>
                          ) : (
                            <ActionForm action={saveProspect.bind(null, search.key, b.ref)} submit="Save as lead" buttonClass="button quiet" />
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
        <p className="empty">{looked.length ? "Nothing clearly wrong with these. Try the next page." : "No business with a website found here. Try a bigger area or every kind."}</p>
      )}
      {(pages > 1 || further) && (
        <nav className="find-note find-pages" aria-label="More websites">
          {current > 1 && <Link href={linkTo(question, current - 1)}>Previous {PER_PAGE}</Link>}
          <span>
            Page {current} of {pages}
          </span>
          {/* Not loaded ahead of a click, because each page visits other people's websites. */}
          {current < pages && (
            <Link prefetch={false} href={linkTo(question, current + 1)}>
              Check the next {PER_PAGE}
            </Link>
          )}
          {further && (
            <Link prefetch={false} href={further}>
              Search the next step
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

export default async function SitesPage({ searchParams }: PageProps<"/admin/gigs/sites">) {
  const user = await requireUser("leads");
  const query = await searchParams;
  const text = (name: string) => (typeof query[name] === "string" ? query[name].trim().slice(0, 80) : "");
  const number = (name: string) => Math.max(1, Math.min(10_000, Math.floor(Number(text(name))) || 1));
  const question: Question = {
    region: (COUNTRY_CODES as readonly string[]).includes(text("country")) && countriesIn(text("country")) ? text("country") : "NG",
    place: text("place"),
    wholeState: false,
    kind: (Object.keys(KINDS) as KindId[]).find((k) => k === text("kind")) ?? null,
    contact: "any",
    word: "",
    withWebsite: true,
    onlyWebsite: true,
    step: number("step") - 1,
  };
  const page = number("page");

  return (
    <>
      <PageTitle title="Find gigs" sub="Businesses that aren’t asking for help, but have a website you could fix or rebuild." />
      <GigTabs here="/admin/gigs/sites" />
      <form action="/admin/gigs/sites" className="card find-form">
        <Field label="Country">
          <select name="country" defaultValue={question.region}>
            {COUNTRY_CODES.map((code) => (
              <option key={code} value={code}>
                {countryName(code)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="City or state (empty for all of it)">
          <input name="place" defaultValue={question.place} placeholder="Lagos" maxLength={80} />
        </Field>
        <Field label="Kind of business">
          <select name="kind" defaultValue={question.kind ?? ""}>
            <option value="">Every kind</option>
            {Object.entries(KINDS).map(([id, k]) => (
              <option key={id} value={id}>
                {k.label}
              </option>
            ))}
          </select>
        </Field>
        <button className="button">Search</button>
      </form>
      {text("country") && (
        <Suspense key={JSON.stringify([question, page])} fallback={<p className="empty">Finding businesses and opening their websites. This can take up to a minute.</p>}>
          {/* eslint-disable-next-line react-hooks/purity -- the page has a limited time to answer */}
          <Results question={question} page={page} user={user} until={Date.now() + CHECK_UNTIL_SECONDS * 1000} />
        </Suspense>
      )}
    </>
  );
}
