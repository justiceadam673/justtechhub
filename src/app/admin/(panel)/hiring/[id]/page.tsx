import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { AutoSelect } from "@/components/admin/AutoSelect";
import { OpeningFields } from "@/components/admin/staff-ui";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getCandidates, getOpening } from "@/lib/staff-data";
import { type Candidate, CANDIDATE_STAGES, OPENING_STATUSES } from "@/lib/staff-types";
import { TEAMS } from "@/lib/teams";
import { deleteCandidate, saveCandidate, saveOpening, setCandidateStage } from "../../../people-actions";

export const metadata: Metadata = { title: "Job" };

function CandidateForm({ opening, person }: { opening: number; person?: Candidate }) {
  return (
    <ActionForm action={saveCandidate.bind(null, opening, person?.id ?? null)} submit={person ? "Save" : "Add"} resetOnSuccess={!person}>
      <div className="fields">
        <Field label="Name">
          <input name="name" defaultValue={person?.name} required maxLength={200} />
        </Field>
        <Field label="Email">
          <input name="email" type="email" defaultValue={person?.email} maxLength={200} />
        </Field>
        <Field label="Phone or WhatsApp">
          <input name="phone" type="tel" defaultValue={person?.phone} maxLength={40} />
        </Field>
        <Field label="CV or portfolio link">
          <input name="link" type="url" defaultValue={person?.link} placeholder="https://" maxLength={500} />
        </Field>
        <Field label="Notes" wide>
          <textarea name="notes" rows={3} defaultValue={person?.notes} maxLength={4000} />
        </Field>
      </div>
    </ActionForm>
  );
}

export default async function OpeningPage({ params }: PageProps<"/admin/hiring/[id]">) {
  await requireUser("people");
  const id = Number((await params).id);
  const opening = Number.isInteger(id) ? await getOpening(id) : undefined;
  if (!opening) notFound();
  const candidates = await getCandidates(id);
  return (
    <>
      <PageTitle title={opening.title} sub={[TEAMS[opening.team].name, opening.kind, opening.location].filter(Boolean).join(", ")}>
        <span className={`tag tag-${opening.status === "open" ? "paid" : "upcoming"}`}>{OPENING_STATUSES[opening.status]}</span>
      </PageTitle>
      <details className="card package-edit">
        <summary>
          <strong>Job details</strong>
        </summary>
        <ActionForm action={saveOpening.bind(null, id)} submit="Save">
          <OpeningFields opening={opening} />
        </ActionForm>
      </details>
      <details className="card package-edit" open={!candidates.length}>
        <summary>
          <strong>Add someone who applied</strong>
        </summary>
        <CandidateForm opening={id} />
      </details>
      {Object.entries(CANDIDATE_STAGES).map(([stage, label]) => {
        const here = candidates.filter((c) => c.stage === stage);
        if (!here.length) return null;
        return (
          <section key={stage}>
            <h2>
              {label} ({here.length})
            </h2>
            {here.map((c) => (
              <div className="plan-item" key={c.id}>
                <details className="card package-edit">
                  <summary>
                    <strong>{c.name}</strong>
                    <span>{c.email || c.phone}</span>
                  </summary>
                  {c.link && (
                    <p>
                      <a href={c.link} target="_blank" rel="noreferrer">
                        Open their CV or portfolio
                      </a>
                    </p>
                  )}
                  <CandidateForm opening={id} person={c} />
                  <ActionForm
                    action={deleteCandidate.bind(null, c.id)}
                    submit="Delete their details"
                    pendingLabel="Deleting…"
                    buttonClass="link-danger"
                    confirm={`Delete everything about ${c.name}? This can’t be undone.`}
                  />
                </details>
                <div>
                  <AutoSelect action={setCandidateStage.bind(null, c.id)} value={c.stage} options={CANDIDATE_STAGES} label={`Stage for ${c.name}`} />
                  {stage === "hired" && <Link href={`/admin/people/new?candidate=${c.id}`}>Add to your staff</Link>}
                </div>
              </div>
            ))}
          </section>
        );
      })}
    </>
  );
}
