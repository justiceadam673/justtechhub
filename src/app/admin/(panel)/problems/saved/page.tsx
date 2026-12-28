import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { ProblemCard } from "@/components/admin/ProblemCard";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { regionName } from "@/lib/countries";
import { getPackages, getSettings } from "@/lib/data";
import { getSavedProblems, PROBLEM_STATUS } from "@/lib/problems";
import { removeProblem, updateProblem } from "../../../problem-actions";

export const metadata: Metadata = { title: "Saved problems" };

export default async function SavedProblemsPage() {
  await requireUser("leads");
  const [saved, packages, settings] = await Promise.all([getSavedProblems(), getPackages(true), getSettings()]);
  return (
    <>
      <PageTitle title="Saved problems" sub="What you chose to work on, with the score and proof from the day you saved it.">
        <Link className="button quiet" href="/admin/problems">
          Find problems
        </Link>
      </PageTitle>
      {saved.length ? (
        <ul className="problems">
          {saved.map((s) => (
            <li key={s.id}>
              <p className="find-note">
                {regionName(s.region)}, saved {s.created_at.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" })}
              </p>
              <ProblemCard problem={s.problem} region={s.region} packages={packages} currency={settings.currency}>
                <ActionForm action={updateProblem.bind(null, s.id)} submit="Save changes" className="problem-notes">
                  <Field label="Where it stands">
                    <select name="status" defaultValue={s.status}>
                      {Object.entries(PROBLEM_STATUS).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Notes">
                    <textarea name="notes" rows={3} defaultValue={s.notes} maxLength={4000} placeholder="Who you talked to and what they said" />
                  </Field>
                </ActionForm>
                <ActionForm action={removeProblem.bind(null, s.id)} submit="Remove" buttonClass="button quiet" confirm="Remove this problem and its notes?" />
              </ProblemCard>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Nothing saved yet. Press “Save this problem” on one you want to solve.</p>
      )}
    </>
  );
}
