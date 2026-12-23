import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { PersonFields } from "@/components/admin/staff-ui";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { today } from "@/lib/dates";
import { getCandidate } from "@/lib/staff-data";
import { mayManage, TEAM_IDS } from "@/lib/teams";
import { addPerson } from "../../../people-actions";

export const metadata: Metadata = { title: "Add someone" };

export default async function NewPersonPage({ searchParams }: PageProps<"/admin/people/new">) {
  const user = await requireUser("people");
  const candidateId = Number((await searchParams).candidate);
  const hired = Number.isInteger(candidateId) ? await getCandidate(candidateId) : undefined;
  return (
    <>
      <PageTitle title="Add someone" sub="You’ll get a link to send them. They choose their own password, so you never need to know it." />
      <ActionForm action={addPerson} submit="Add and make their link" className="card" resetOnSuccess>
        <PersonFields
          person={hired ? { name: hired.name, email: hired.email, phone: hired.phone, job_title: hired.job_title, teams: [hired.team], started_on: today() } : { started_on: today() }}
          choices={TEAM_IDS.filter((t) => mayManage(user, [t]))}
        />
      </ActionForm>
    </>
  );
}
