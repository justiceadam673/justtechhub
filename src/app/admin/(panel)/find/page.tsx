import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { CONTINENTS, countriesIn, COUNTRY_CODES, countryName, regionName, WORLD } from "@/lib/countries";
import { CONTACTS, type ContactId, KINDS, type KindId, networkOf } from "@/lib/map-data";
import { NETWORK_NAMES, socialLookup, socialSearch, whatsappNumber } from "@/lib/outreach";
import { findBusinesses, type Question, savedRefs } from "@/lib/prospects";
import { saveProspect } from "../../actions";

export const metadata: Metadata = { title: "Find clients" };
export const maxDuration = 60;

const PER_PAGE = 100;

function linkTo(q: Question, page = 1) {
  const query = new URLSearchParams({ country: q.region, contact: q.contact });
  if (q.place) query.set("place", q.place);
  if (q.wholeState) query.set("area", "state");
  if (q.kind) query.set("kind", q.kind);
  if (q.word) query.set("word", q.word);
  if (q.withWebsite) query.set("all", "1");
  if (q.step) query.set("step", String(q.step + 1));
  if (page > 1) query.set("page", String(page));
  return `/admin/find?${query}`;
}

function SocialSearch({ question }: { question: Question }) {
  const what = question.word || (question.kind ? KINDS[question.kind].social : "business");
  const place = question.place || (question.region === WORLD ? "" : regionName(question.region));
  return (
    <section className="card find-social">
      <h2>Look on social media too</h2>
      <p>Each button opens a Google search of that network for “{[what, place].filter(Boolean).join(" ")}” with contact details.</p>
      <div>
        {NETWORK_NAMES.map((network) => (
          <a key={network} className="button quiet" href={socialSearch(network, what, place)} target="_blank" rel="noreferrer">
            {network}
          </a>
        ))}
      </div>
    </section>
  );
}

async function Results({ question, page }: { question: Question; page: number }) {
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

  const saved = await savedRefs();
  const pages = Math.max(1, Math.ceil(search.businesses.length / PER_PAGE));
  const current = Math.min(page, pages);
  const list = search.businesses.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const further = search.step + 1 < search.steps && linkTo({ ...question, step: search.step + 1 });

  return (
    <>
      <h2>
        {search.count.toLocaleString("en")} {search.count === 1 ? "business" : "businesses"} you can contact in {search.label.replace(/^All/, "all")}
        {question.withWebsite ? "" : ", with no website listed"}
      </h2>
      {search.steps > 1 && (
        <p className="find-note">
          <span>
            This area is searched in {search.steps} steps{question.place ? "" : ", the biggest cities first"}. This is step {search.step + 1}.
          </span>
          {further && <Link href={further}>Search the next step</Link>}
        </p>
      )}
      <p className="find-note">
        {search.count > search.businesses.length && (
          <span>Showing the best {search.businesses.length.toLocaleString("en")}. Choose a kind or a city to see others.</span>
        )}
        <span>
          Business data from{" "}
          <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">
            Overture Maps
          </a>
          , towns ©{" "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap contributors
          </a>
        </span>
      </p>
      {search.others.length > 0 && (
        <p className="find-note find-others">
          <span>Meant another place?</span>
          {search.others.map((other) => (
            <Link
              key={other.country + other.label}
              href={linkTo({ ...question, region: other.country, place: other.place, wholeState: other.wholeState, step: 0 })}
            >
              {other.label}
            </Link>
          ))}
        </p>
      )}
      {list.length ? (
        <div className="sheet">
          <table>
            <thead>
              <tr>
                <th>Business</th>
                <th>Contact</th>
                <th>Social media</th>
                {question.withWebsite && <th>Website</th>}
                <th>Lead</th>
              </tr>
            </thead>
            <tbody>
              {list.map((b) => {
                const whatsapp = b.phone && whatsappNumber(b.phone);
                const known = new Set(b.socials.map(networkOf));
                return (
                  <tr key={b.ref}>
                    <td>
                      {b.name}
                      <small>{[b.kind, b.address].filter(Boolean).join(", ")}</small>
                    </td>
                    <td className="find-links find-contact">
                      {b.phone && <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`}>{b.phone}</a>}
                      {whatsapp && (
                        <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">
                          Try WhatsApp
                        </a>
                      )}
                      {b.email && <a href={`mailto:${b.email}`}>{b.email}</a>}
                    </td>
                    <td className="find-links">
                      {b.socials.map((link) => (
                        <a key={link} href={link} target="_blank" rel="noreferrer">
                          {networkOf(link) ?? "Social page"}
                        </a>
                      ))}
                      <details>
                        <summary>Look up</summary>
                        {NETWORK_NAMES.filter((n) => !known.has(n)).map((network) => (
                          <a key={network} href={socialLookup(network, b.name, question.place || (b.address.split(", ").at(-1) ?? ""))} target="_blank" rel="noreferrer">
                            {network}
                          </a>
                        ))}
                      </details>
                    </td>
                    {question.withWebsite && (
                      <td>
                        {b.website ? (
                          <a href={b.website} target="_blank" rel="noreferrer">
                            Has one
                          </a>
                        ) : (
                          <span className="tag tag-due">None listed</span>
                        )}
                      </td>
                    )}
                    <td>
                      {saved.has(b.ref) ? (
                        <Link href={`/admin/leads/${saved.get(b.ref)}`}>Open lead</Link>
                      ) : (
                        <ActionForm action={saveProspect.bind(null, search.key, b.ref)} submit="Save as lead" buttonClass="button quiet" />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">Nothing on the map fits. Try a bigger area, another kind of business or fewer words.</p>
      )}
      {(pages > 1 || further) && (
        <nav className="find-note find-pages" aria-label="More businesses">
          {current > 1 && <Link href={linkTo(question, current - 1)}>Previous {PER_PAGE}</Link>}
          <span>
            Page {current} of {pages}
          </span>
          {current < pages && <Link href={linkTo(question, current + 1)}>Next {PER_PAGE}</Link>}
          {further && <Link href={further}>Search the next step</Link>}
        </nav>
      )}
    </>
  );
}

export default async function FindPage({ searchParams }: PageProps<"/admin/find">) {
  await requireUser("leads");
  const query = await searchParams;
  const text = (name: string) => (typeof query[name] === "string" ? query[name].trim().slice(0, 80) : "");
  const number = (name: string) => Math.max(1, Math.min(10_000, Math.floor(Number(text(name))) || 1));
  const question: Question = {
    region: countriesIn(text("country")) ? text("country") : "NG",
    place: text("place"),
    wholeState: text("area") === "state",
    kind: (Object.keys(KINDS) as KindId[]).find((k) => k === text("kind")) ?? null,
    contact: (Object.keys(CONTACTS) as ContactId[]).find((c) => c === text("contact")) ?? "any",
    word: text("word"),
    withWebsite: text("all") === "1",
    step: number("step") - 1,
  };
  const page = number("page");
  const asked = Boolean(text("country") || question.place);

  return (
    <>
      <PageTitle
        title="Find clients"
        sub="Look for businesses in a city, a state, a country or the whole world. Everyone shown has a phone number or an email."
      />
      <form action="/admin/find" className="card find-form">
        <Field label="Country or region">
          <select name="country" defaultValue={question.region}>
            <optgroup label="Wider">
              <option value={WORLD}>The whole world</option>
              {Object.entries(CONTINENTS).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Countries">
              {COUNTRY_CODES.map((code) => (
                <option key={code} value={code}>
                  {countryName(code)}
                </option>
              ))}
            </optgroup>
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
        <Field label="Name or word (optional)">
          <input name="word" defaultValue={question.word} placeholder="bakery" maxLength={80} />
        </Field>
        <Field label="Must have">
          <select name="contact" defaultValue={question.contact}>
            {Object.entries(CONTACTS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Website">
          <select name="all" defaultValue={question.withWebsite ? "1" : ""}>
            <option value="">None listed</option>
            <option value="1">With or without</option>
          </select>
        </Field>
        <button className="button">Search</button>
      </form>
      {asked && (
        <>
          <SocialSearch question={question} />
          <Suspense
            key={JSON.stringify(question)}
            fallback={<p className="empty">Searching the map. The first search of the day can take up to a minute.</p>}
          >
            <Results question={question} page={page} />
          </Suspense>
        </>
      )}
    </>
  );
}
