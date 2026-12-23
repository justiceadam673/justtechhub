import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { KINDS, type KindId } from "@/lib/map-data";
import { COUNTRIES, type CountryId, findBusinesses, savedRefs } from "@/lib/prospects";
import { saveProspect } from "../../actions";

export const metadata: Metadata = { title: "Find clients" };
export const maxDuration = 60;

const DISTANCES = [2, 5, 10];

async function Results({ country, place, kind, km, all }: { country: CountryId; place: string; kind: KindId; km: number; all: boolean }) {
  const search = await findBusinesses(country, place, kind, km).catch((error) => {
    console.error("Map search failed", error);
    return null;
  });
  if (!search) return <p className="notice">The map service is busy or didn’t answer. Wait a minute and search again.</p>;
  if (!search.found)
    return (
      <p className="empty">
        No place called {search.place} in {COUNTRIES[country]}. Check the spelling, or try the nearest town.
      </p>
    );

  const saved = await savedRefs();
  const reachable = search.businesses.filter((b) => !b.website && (b.phone || b.email));
  const list = all ? search.businesses : reachable;
  const toggle = new URLSearchParams({ country, place, kind, km: String(km), ...(all ? {} : { all: "1" }) });

  return (
    <>
      <h2>
        {reachable.length} with no website listed and a way to reach them, out of {search.businesses.length} found
      </h2>
      <p className="find-note">
        <Link href={`/admin/find?${toggle}`}>{all ? "Show only the best prospects" : `Show all ${search.businesses.length}`}</Link>
        <span>
          Business data ©{" "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap contributors
          </a>
        </span>
      </p>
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
                    <a href={`https://www.openstreetmap.org/${b.ref}`} target="_blank" rel="noreferrer">
                      {b.name}
                    </a>
                    <small>{[b.kind, b.address].filter(Boolean).join(", ")}</small>
                  </td>
                  <td>
                    {b.phone || b.email || "None listed"}
                    {b.phone && b.email && <small>{b.email}</small>}
                  </td>
                  <td>{b.website ? "Has one" : <span className="tag tag-due">None listed</span>}</td>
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
          {search.businesses.length
            ? "None of these list a phone or email. Show them all to look through the names."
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
        <Suspense key={[country, place, kind, km].join()} fallback={<p className="empty">Searching the map. This can take up to a minute.</p>}>
          <Results {...{ country, place, kind, km, all }} />
        </Suspense>
      )}
    </>
  );
}
