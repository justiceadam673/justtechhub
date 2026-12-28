import { regionName, WORLD } from "@/lib/countries";
import { formatMoney } from "@/lib/money";
import type { RankedProblem, Voice } from "@/lib/problem-search";
import { existingSolutions, lookFurther } from "@/lib/problem-search";
import type { Package } from "@/lib/types";

const count = (n: number, one: string) => `${n.toLocaleString("en")} ${n === 1 ? one : `${one}s`}`;
const placeName = (region: string) => (region === WORLD ? "" : regionName(region));

function Voices({ list }: { list: Voice[] }) {
  return (
    <ul>
      {list.map((v) => (
        <li key={v.url}>
          <a href={v.url} target="_blank" rel="noreferrer">
            {v.title}
          </a>{" "}
          <small>{v.from}</small>
        </li>
      ))}
    </ul>
  );
}

/** One problem: how pressing it is, the proof, and what could be built. */
export function ProblemCard({
  problem: p,
  region,
  position,
  packages,
  currency,
  children,
}: {
  problem: RankedProblem;
  region: string;
  position?: number;
  packages: Package[];
  currency: string;
  children?: React.ReactNode;
}) {
  const place = placeName(region);
  const pack = packages.find((x) => x.code === p.price);
  const clients = p.kind && `/admin/find?${new URLSearchParams({ country: region, kind: p.kind })}`;
  const about = p.topic ? p.title : p.title.split(":")[0];
  return (
    <article className="card problem">
      <header>
        <h2>
          {position && <span>{position}</span>}
          {p.title}
        </h2>
        <div className="problem-score">
          <strong>{p.score}</strong> <small>out of 100</small>
          <div aria-hidden="true">
            <i style={{ width: `${p.score}%` }} />
          </div>
        </div>
        <p>{p.who}</p>
      </header>
      <div className="problem-body">
        <section>
          <h3>Why it matters</h3>
          {p.need && (
            <p>
              <strong>{p.need.outOf100} of every 100</strong> {p.need.says}
              {p.need.middle ? `, in the middle country of ${regionName(region).replace(/^the whole/, "the")}` : ""}.{" "}
              <a href={`https://data.worldbank.org/indicator/${p.need.code}${/^[A-Z]{2}$/.test(region) ? `?locations=${region}` : ""}`} target="_blank" rel="noreferrer">
                World Bank, {p.need.year}
              </a>
            </p>
          )}
          {p.headlines > 0 && (
            <>
              <p>{count(p.headlines, "headline")} in the last 30 days</p>
              <Voices list={p.news} />
            </>
          )}
          {p.questions > 0 && (
            <>
              <p>{count(p.questions, "question")} people asked online, from anywhere in the world</p>
              <Voices list={p.asks} />
            </>
          )}
        </section>
        <section>
          <h3>A possible solution</h3>
          <p>{p.build}</p>
          <dl>
            <dt>Build first</dt>
            <dd>{p.first}</dd>
            <dt>How it earns</dt>
            <dd>{p.earns}</dd>
            {pack?.price_minor != null && (
              <>
                <dt>If a client orders it</dt>
                <dd>
                  {pack.name}, {pack.price_from && "from "}
                  {formatMoney(pack.price_minor, currency)}
                </dd>
              </>
            )}
          </dl>
        </section>
      </div>
      <footer>
        {children}
        {clients && (
          <a className="button quiet" href={clients}>
            Find businesses with this problem
          </a>
        )}
        <details>
          <summary>Look further</summary>
          <a href={existingSolutions(about, place)} target="_blank" rel="noreferrer">
            Who solves it already
          </a>
          {lookFurther(about, place).map(([name, url]) => (
            <a key={name} href={url} target="_blank" rel="noreferrer">
              {name}
            </a>
          ))}
        </details>
      </footer>
    </article>
  );
}
