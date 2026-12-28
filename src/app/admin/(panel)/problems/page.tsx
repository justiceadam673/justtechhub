import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/ActionForm";
import { ProblemCard } from "@/components/admin/ProblemCard";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { CONTINENTS, countriesIn, COUNTRY_CODES, countryName, regionName, WORLD } from "@/lib/countries";
import { getPackages, getSettings } from "@/lib/data";
import { TOPICS } from "@/lib/problem-list";
import { guesses, lookFurther, type ProblemQuestion, topicOf, WEIGHTS } from "@/lib/problem-search";
import { findProblems, getSavedProblems } from "@/lib/problems";
import { saveProblem } from "../../problem-actions";

export const metadata: Metadata = { title: "Find problems" };
export const maxDuration = 60;

function LookElsewhere({ question }: { question: ProblemQuestion }) {
  const about = question.word || (question.topic ? TOPICS[question.topic].label : "problem");
  return (
    <section className="card find-social">
      <h2>Look on forums and social media too</h2>
      <p>Each button opens a Google search of that place for “{about}”.</p>
      <div>
        {lookFurther(about, question.region === WORLD ? "" : regionName(question.region)).map(([name, url]) => (
          <a key={name} className="button quiet" href={url} target="_blank" rel="noreferrer">
            {name}
          </a>
        ))}
      </div>
    </section>
  );
}

async function Results({ question }: { question: ProblemQuestion }) {
  const [found, saved, packages, settings] = await Promise.all([findProblems(question), getSavedProblems(), getPackages(true), getSettings()]);
  const kept = new Set(saved.filter((s) => s.region === question.region).map((s) => s.ref));
  const ideas = found.problems.length < 2 ? guesses(question.word) : [];
  const about = question.word ? ` about “${question.word}”` : question.topic ? ` in ${TOPICS[question.topic].label.toLowerCase()}` : "";
  return (
    <>
      <h2>
        {found.problems.length} {found.problems.length === 1 ? "problem" : "problems"}
        {about}, {question.region === WORLD ? "the whole world" : regionName(question.region)}
      </h2>
      {found.missing.length > 0 && (
        <p className="notice">Couldn’t read {found.missing.join(" and ")} this time, so some scores are too low. Search again in 10 minutes.</p>
      )}
      <details className="find-note problem-how">
        <summary>How the ranking works</summary>
        <p>
          Up to {WEIGHTS.need} points for how many people have the problem, from World Bank figures. Up to {WEIGHTS.news} for how often it was in the{" "}
          {found.headlines.toLocaleString("en")} headlines collected for this area in the last 30 days. Up to {WEIGHTS.asks} for how much people ask about it on
          Hacker News and Stack Exchange. A problem nobody has measured can get {WEIGHTS.news + WEIGHTS.asks} at most.
        </p>
        <p>The solutions are ideas to start from. Talk to ten people who have the problem before you build.</p>
      </details>
      {found.problems.length ? (
        <ol className="problems">
          {found.problems.map((p, i) => (
            <li key={p.ref}>
              <ProblemCard problem={p} region={question.region} position={i + 1} packages={packages} currency={settings.currency}>
                {kept.has(p.ref) ? (
                  <Link className="button quiet" href="/admin/problems/saved">
                    Saved
                  </Link>
                ) : (
                  <ActionForm action={saveProblem.bind(null, question, p.ref)} submit="Save this problem" />
                )}
              </ProblemCard>
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty">
          No proof of a problem{about} in what was read. {question.word ? "Look on the forums below, or try another word." : "Try another topic or a bigger area."}
        </p>
      )}
      {ideas.length > 0 && (
        <section className="card problem-others">
          <h2>Guesses to test about “{question.word}”</h2>
          <p>There is little or no proof for these yet. Ask people which of them is true before you build.</p>
          <ul>
            {ideas.map((idea) => (
              <li key={idea.title}>
                <strong>{idea.title}.</strong> {idea.build} Start here: {idea.first}
              </li>
            ))}
          </ul>
        </section>
      )}
      {found.others.length > 0 && (
        <section className="card problem-others">
          <h2>Also being asked or reported</h2>
          <p>These don’t fit a problem above. One of them may be an idea nobody has worked on.</p>
          <ul>
            {found.others.map((v) => (
              <li key={v.url}>
                <a href={v.url} target="_blank" rel="noreferrer">
                  {v.title}
                </a>{" "}
                <small>{v.from}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default async function ProblemsPage({ searchParams }: PageProps<"/admin/problems">) {
  await requireUser("leads");
  const query = await searchParams;
  const text = (name: string) => (typeof query[name] === "string" ? query[name].trim().slice(0, 80) : "");
  const question: ProblemQuestion = {
    region: countriesIn(text("country")) ? text("country") : "NG",
    topic: topicOf(text("topic")),
    word: text("word"),
  };

  return (
    <>
      <PageTitle title="Find problems" sub="Real problems people have, the most pressing first, each with something you could build.">
        <Link className="button quiet" href="/admin/problems/saved">
          Saved problems
        </Link>
      </PageTitle>
      <form action="/admin/problems" className="card find-form">
        <Field label="Problem or word (optional)">
          <input name="word" defaultValue={question.word} placeholder="rent" maxLength={80} />
        </Field>
        <Field label="Topic">
          <select name="topic" defaultValue={question.topic ?? ""}>
            <option value="">Every topic</option>
            {Object.entries(TOPICS).map(([id, t]) => (
              <option key={id} value={id}>
                {t.label}
              </option>
            ))}
          </select>
        </Field>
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
        <button className="button">Search</button>
      </form>
      <Suspense key={JSON.stringify(question)} fallback={<p className="empty">Reading the figures, the newspapers and what people ask. This can take half a minute.</p>}>
        <Results question={question} />
      </Suspense>
      <LookElsewhere question={question} />
    </>
  );
}
