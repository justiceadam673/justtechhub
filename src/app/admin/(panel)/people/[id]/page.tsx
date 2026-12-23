import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { PersonFields, PersonState } from "@/components/admin/staff-ui";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { formatDate, today } from "@/lib/dates";
import { whatsappNumber } from "@/lib/outreach";
import { getLeave, getPerson, getTasks, getVisibleProjects } from "@/lib/staff-data";
import { LEAVE_STATUSES, TASK_STATUSES } from "@/lib/staff-types";
import { can, mayManage, TEAM_IDS, TEAMS, teamNames } from "@/lib/teams";
import { invitePerson, setActive, updatePerson } from "../../../people-actions";

export const metadata: Metadata = { title: "Person" };

export default async function PersonPage({ params }: PageProps<"/admin/people/[id]">) {
  const user = await requireUser();
  const id = Number((await params).id);
  const person = Number.isInteger(id) ? await getPerson(id) : undefined;
  const hr = can(user, "people");
  if (!person || (!person.active && !hr)) notFound();
  const [tasks, projects, leave] = await Promise.all([
    getTasks(user, { assignee: id, open: true }),
    getVisibleProjects(user, { person: id }),
    hr ? getLeave({ person: id }) : [],
  ]);
  const manages = mayManage(user, person.teams);
  const whatsapp = whatsappNumber(person.phone);
  return (
    <>
      <PageTitle title={person.name} sub={[person.job_title, teamNames(person.teams)].filter(Boolean).join(", ")}>
        <PersonState person={person} />
        <a className="button quiet" href={`mailto:${person.email}`}>
          Email
        </a>
        {whatsapp && (
          <a className="button quiet" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
        )}
      </PageTitle>

      <ul className="duties">
        {person.teams.map((t) => (
          <li key={t}>
            <Link href={`/admin/teams/${t}`}>{TEAMS[t].name}</Link>
            <span>{TEAMS[t].does}</span>
          </li>
        ))}
      </ul>

      <div className="split">
        <section>
          <h2>Working on</h2>
          {tasks.length ? (
            <ul className="rows">
              {tasks.map((t) => (
                <li key={t.id}>
                  <Link href={`/admin/tasks/${t.id}`}>
                    <strong>{t.title}</strong>
                    <span>{t.project_title ?? TEAMS[t.team].name}</span>
                  </Link>
                  <span className={`tag tag-${t.status}`}>{TASK_STATUSES[t.status]}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">No open tasks that you can see.</p>
          )}
        </section>
        <section>
          <h2>Projects</h2>
          {projects.length ? (
            <ul className="rows">
              {projects.map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/projects/${p.id}`}>
                    <strong>{p.title}</strong>
                    <span>{p.client_business || p.client_name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">No projects that you can see.</p>
          )}
        </section>
      </div>

      {hr && leave.length > 0 && (
        <>
          <h2>Time off</h2>
          <ul className="rows">
            {leave.map((l) => (
              <li key={l.id}>
                <span>
                  {l.kind}, {formatDate(l.starts_on)} to {formatDate(l.ends_on)}
                </span>
                <span className={`tag tag-${l.status}`}>{LEAVE_STATUSES[l.status]}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {manages ? (
        <>
          <h2>Staff record</h2>
          <ActionForm action={updatePerson.bind(null, id)} submit="Save" className="card">
            <PersonFields person={{ ...person, started_on: person.started_on ?? (person.joined ? null : today()) }} choices={TEAM_IDS.filter((t) => mayManage(user, [t]))} />
          </ActionForm>
          {id !== user.id && (
            <>
              <h2>Access</h2>
              <div className="card access">
                {person.active && (
                  <ActionForm
                    action={invitePerson.bind(null, id)}
                    submit={person.joined ? "Make a link to reset their password" : "Make a new sign-in link"}
                    pendingLabel="Making it…"
                    buttonClass="button quiet"
                  />
                )}
                <ActionForm
                  action={setActive.bind(null, id, !person.active)}
                  submit={person.active ? "Remove their access" : "Give them access again"}
                  buttonClass={person.active ? "link-danger" : "button quiet"}
                  confirm={person.active ? `Remove access for ${person.name}? They’re signed out at once and their open work becomes unassigned.` : undefined}
                />
              </div>
            </>
          )}
        </>
      ) : (
        hr && <p className="aside-note">Only Leadership can change this person’s record.</p>
      )}
    </>
  );
}
