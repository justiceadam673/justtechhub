import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { COUNTRIES, type CountryId } from "@/lib/countries";
import { KINDS, type KindId } from "@/lib/map-data";
import { contactSearch } from "@/lib/outreach";
import { findBusinesses, savedRefs } from "@/lib/prospects";
import { saveProspect } from "../../actions";

export const metadata: Metadata = { title: "Find clients" };
export const maxDuration = 60;

const DISTANCES = [2, 5, 10];

async function Results({ country, place, kind, km, all }: { country: CountryId; place: string; kind: KindId; km: number; all: boolean }) {
  const search = await findBusinesses(country, place, kind, km).catch((error) => {
    console.error("Map search failed", error);
    return "failed" as const;
  });
  if (search === "failed") return <p className="notice">The map didn’t answer. Wait a minute and search again.</p>;
  if (!search)
    return (
      <p className="empty">
        No place called {place} in {COUNTRIES[country]}. Check the spelling, or try the nearest town.
      </p>
    );

  const saved = await savedRefs();
  const prospects = search.businesses.filter((b) => !b.website);
  const list = all ? search.businesses : prospects;
  const link = (change: Record<string, string>) => `/admin/find?${new URLSearchParams({ country, place, kind, km: String(km), ...change })}`;

  return (
    <>
      <h2>
        {search.withoutWebsite} of {search.total} around {search.place} have no website listed, {search.reachable} with a phone or email
      </h2>
      <p className="find-note">
        {search.total > 0 && (
          <Link href={link(all ? {} : { all: "1" })}>{all ? "Show only those with no website" : "Show those with a website too"}</Link>
        )}
        {list.length < (all ? search.total : search.withoutWebsite) && <span>Showing the best {list.length}</span>}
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
      {search.alternatives.length > 0 && (
        <p className="find-note find-others">
          <span>Meant another place?</span>
          {search.alternatives.map((other) => (
            <Link key={other} href={link({ place: other })}>
              {other}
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
                <th>Website</th>
                <th>Lead</th>
              </tr>
            </thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.ref}>
                  <td>
                    {b.name}
                    <small>{[b.kind, b.address].filter(Boolean).join(", ")}</small>
                  </td>
                  <td>
                    {b.phone || b.email || (
                      <a className="button quiet" href={contactSearch(b.name, search.place)} target="_blank" rel="noreferrer">
                        Find their contact
                      </a>
                    )}
                    {b.phone && b.email && <small>{b.email}</small>}
                    {b.social && (
                      <small>
                        <a href={b.social} target="_blank" rel="noreferrer">
                          Social page
                        </a>
                      </small>
                    )}
                  </td>
                  <td>{b.website ? (
                      <a href={/^https?:/i.test(b.website) ? b.website : `https://${b.website}`} target="_blank" rel="noreferrer">
                        Has one
                      </a>
                    ) : (
                      <span className="tag tag-due">None listed</span>
                    )}</td>
                  <td>
                    {saved.has(b.ref) ? (
                      <Link href={`/admin/leads/${saved.get(b.ref)}`}>Open lead</Link>
                    ) : (
                      <ActionForm action={saveProspect.bind(null, search.key, b.ref)} submit="Save as lead" buttonClass="button quiet" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">
          {search.total
            ? "All of these already have a website. Show them all to look through the names."
            : "Nothing of this kind is on the map here. Try a wider distance or another kind of business."}
        </p>
      )}
    </>
  );
}

export default async function FindPage({ searchParams }: PageProps<"/admin/find">) {
  await requireUser("leads");
  const query = await searchParams;
  const place = typeof query.place === "string" ? query.place.trim() : "";
  const country = (Object.keys(COUNTRIES) as CountryId[]).find((c) => c === query.country) ?? "NG";
  const kind = (Object.keys(KINDS) as KindId[]).find((k) => k === query.kind) ?? "shops";
  const km = DISTANCES.find((d) => String(d) === query.km) ?? 5;
  const all = query.all === "1";

  return (
    <>
      <PageTitle title="Find clients" sub="Look for businesses around a town that have no website listed, then save the good ones as leads." />
      <form action="/admin/find" className="card find-form">
        <Field label="Town or area">
          <input name="place" defaultValue={place} placeholder="Ikeja" required maxLength={60} />
        </Field>
        <Field label="Country">
          <select name="country" defaultValue={country}>
            {Object.entries(COUNTRIES).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Kind of business">
          <select name="kind" defaultValue={kind}>
            {Object.entries(KINDS).map(([id, k]) => (
              <option key={id} value={id}>
                {k.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Within">
          <select name="km" defaultValue={km}>
            {DISTANCES.map((d) => (
              <option key={d} value={d}>
                {d} km
              </option>
            ))}
          </select>
        </Field>
        <button className="button">Search</button>
      </form>
      {place && (
        <Suspense key={[country, place, kind, km].join()} fallback={<p className="empty">Searching the map. The first search of the day can take up to a minute.</p>}>
          <Results {...{ country, place, kind, km, all }} />
        </Suspense>
      )}
    </>
  );
}
