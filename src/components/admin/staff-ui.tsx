import Link from "next/link";
import { formatDate, formatDateTime } from "@/lib/dates";
import type { VisibleProject } from "@/lib/staff-data";
import { type HandbookPage, JOB_KINDS, type Note, type Opening, OPENING_STATUSES, type Person, PRIORITIES, type Task, TASK_KINDS, TASK_STATUSES, type TaskRow, type TaskStatus, type Ticket } from "@/lib/staff-types";
import { TEAM_IDS, teamNames, TEAMS, type TeamId } from "@/lib/teams";
import type { Client } from "@/lib/types";
import { setTaskStatus } from "@/app/admin/work-actions";
import { AutoSelect } from "./AutoSelect";
import { Field, PersonSelect } from "./ui";

export function OptionSelect({ name, options, value }: { name: string; options: Record<string, string> | readonly string[]; value?: string }) {
  const list = Array.isArray(options) ? options.map((o: string) => [o, o]) : Object.entries(options);
  return (
    <select name={name} defaultValue={value}>
      {list.map(([id, label]) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
    </select>
  );
}

export function TeamSelect({ value, empty }: { value?: TeamId | null; empty?: string }) {
  return (
    <select name="team" defaultValue={value ?? ""} required={!empty}>
      {empty ? <option value="">{empty}</option> : <option value="" disabled>Choose a team</option>}
      {TEAM_IDS.map((id) => (
        <option key={id} value={id}>
          {TEAMS[id].name}
        </option>
      ))}
    </select>
  );
}

export function ProjectSelect({ projects, value, title }: { projects: Pick<VisibleProject, "id" | "title">[]; value?: number | null; title?: string | null }) {
  // Someone may hold a task on a project that they can no longer open. Its name still has to survive a save.
  const missing = value && !projects.some((p) => p.id === value);
  return (
    <select name="project_id" defaultValue={value ?? ""}>
      <option value="">None</option>
      {missing && <option value={value}>{title ?? "Current project"}</option>}
      {projects.map((p) => (
        <option key={p.id} value={p.id}>
          {p.title}
        </option>
      ))}
    </select>
  );
}

export function PriorityTag({ priority }: { priority: keyof typeof PRIORITIES }) {
  if (priority === "normal") return null;
  return <span className={`tag tag-${priority}`}>{PRIORITIES[priority]}</span>;
}

export function DueTag({ date, now }: { date: string | null; now: string }) {
  if (!date) return null;
  return <span className={`tag tag-${date < now ? "overdue" : date === now ? "due" : "upcoming"}`}>{date === now ? "Due today" : `Due ${formatDate(date)}`}</span>;
}

/** Tasks in columns by how far along they are. Changing the status moves the card. */
export function TaskBoard({ tasks, now }: { tasks: TaskRow[]; now: string }) {
  return (
    <div className="board board-4">
      {(Object.keys(TASK_STATUSES) as TaskStatus[]).map((status) => {
        const here = tasks.filter((t) => t.status === status);
        return (
          <section key={status} aria-label={TASK_STATUSES[status]}>
            <h2>
              {TASK_STATUSES[status]} <span>{here.length}</span>
            </h2>
            <ul>
              {here.map((t) => (
                <li key={t.id}>
                  <Link href={`/admin/tasks/${t.id}`}>
                    <strong>{t.title}</strong>
                    <span>{[t.kind !== "task" && TASK_KINDS[t.kind], t.project_title ?? TEAMS[t.team].name].filter(Boolean).join(", ")}</span>
                  </Link>
                  <span className="by">{t.assignee ?? "Nobody yet"}</span>
                  {status !== "done" && (t.priority !== "normal" || t.due_date) && (
                    <div className="tags">
                      <PriorityTag priority={t.priority} />
                      <DueTag date={t.due_date} now={now} />
                    </div>
                  )}
                  <AutoSelect action={setTaskStatus.bind(null, t.id)} value={t.status} options={TASK_STATUSES} label={`Status of ${t.title}`} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function TaskFields({
  task,
  people,
  projects,
}: {
  task?: Partial<Task> & { project_title?: string | null };
  people: Pick<Person, "id" | "name">[];
  projects: Pick<VisibleProject, "id" | "title">[];
}) {
  return (
    <div className="fields">
      <Field label="What needs doing" wide>
        <input name="title" defaultValue={task?.title} required maxLength={200} />
      </Field>
      <Field label="Team">
        <TeamSelect value={task?.team} />
      </Field>
      <Field label="Who does it">
        <PersonSelect name="assignee_id" people={people} value={task?.assignee_id} />
      </Field>
      <Field label="Project">
        <ProjectSelect projects={projects} value={task?.project_id} title={task?.project_title} />
      </Field>
      <Field label="Kind">
        <OptionSelect name="kind" options={TASK_KINDS} value={task?.kind ?? "task"} />
      </Field>
      <Field label="Priority">
        <OptionSelect name="priority" options={PRIORITIES} value={task?.priority ?? "normal"} />
      </Field>
      <Field label="Due">
        <input name="due_date" type="date" defaultValue={task?.due_date ?? ""} />
      </Field>
      <Field label="Details" wide>
        <textarea name="details" rows={6} defaultValue={task?.details} maxLength={8000} />
      </Field>
    </div>
  );
}

export function Notes({ notes }: { notes: Note[] }) {
  return (
    <ol className="history">
      {notes.map((n) => (
        <li key={n.id}>
          <time>{[n.author, formatDateTime(n.created_at)].filter(Boolean).join(", ")}</time>
          <p>{n.body}</p>
        </li>
      ))}
    </ol>
  );
}

export function PersonFields({ person, choices }: { person?: Partial<Person>; choices: readonly TeamId[] }) {
  return (
    <div className="fields">
      <Field label="Name">
        <input name="name" defaultValue={person?.name === person?.email ? "" : person?.name} required maxLength={200} />
      </Field>
      <Field label="Email" hint="They sign in with this.">
        <input name="email" type="email" defaultValue={person?.email} required maxLength={200} />
      </Field>
      <Field label="Job title" hint="For example: Frontend engineer">
        <input name="job_title" defaultValue={person?.job_title} maxLength={120} />
      </Field>
      <Field label="Phone or WhatsApp">
        <input name="phone" type="tel" defaultValue={person?.phone} maxLength={40} />
      </Field>
      <Field label="Started on">
        <input name="started_on" type="date" defaultValue={person?.started_on ?? ""} />
      </Field>
      <fieldset className="team-choice wide">
        <legend>Teams</legend>
        <p>A team decides what someone can open. Choose more than one if they do more than one job.</p>
        {choices.map((id) => (
          <label key={id}>
            <input type="checkbox" name="teams" value={id} defaultChecked={person?.teams?.includes(id)} />
            <span>
              <strong>{TEAMS[id].name}</strong>
              <small>{TEAMS[id].opens}</small>
            </span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}

export function TicketFields({
  ticket,
  people,
  projects,
  clients,
}: {
  ticket?: Ticket;
  people: Pick<Person, "id" | "name">[];
  projects: Pick<VisibleProject, "id" | "title">[];
  clients: Pick<Client, "id" | "name" | "business">[];
}) {
  return (
    <div className="fields">
      <Field label="What’s wrong" wide>
        <input name="subject" defaultValue={ticket?.subject} required maxLength={200} />
      </Field>
      <Field label="Project" hint="Sets the client too.">
        <ProjectSelect projects={projects} value={ticket?.project_id} />
      </Field>
      <Field label="Client" hint="For anything that isn’t about a project.">
        <select name="client_id" defaultValue={ticket?.client_id ?? ""}>
          <option value="">None</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.business || c.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Priority">
        <OptionSelect name="priority" options={PRIORITIES} value={ticket?.priority ?? "normal"} />
      </Field>
      <Field label="Who handles it">
        <PersonSelect name="assignee_id" people={people} value={ticket?.assignee_id} />
      </Field>
      <Field label="Details" wide>
        <textarea name="details" rows={6} defaultValue={ticket?.details} maxLength={8000} />
      </Field>
    </div>
  );
}

export function PeopleRows({ people }: { people: Person[] }) {
  return (
    <ul className="rows">
      {people.map((p) => (
        <li key={p.id}>
          <Link href={`/admin/people/${p.id}`}>
            <strong>{p.name}</strong>
            <span>{p.job_title || teamNames(p.teams)}</span>
          </Link>
          <PersonState person={p} />
        </li>
      ))}
    </ul>
  );
}

export function PersonState({ person }: { person: Person }) {
  if (!person.active) return <span className="tag">No longer here</span>;
  if (!person.joined) return <span className="tag tag-due">Hasn’t signed in yet</span>;
  if (person.away_until) return <span className="tag tag-upcoming">Away until {formatDate(person.away_until)}</span>;
  return null;
}

export function OpeningFields({ opening }: { opening?: Opening }) {
  return (
    <div className="fields">
      <Field label="Job title">
        <input name="title" defaultValue={opening?.title} required maxLength={120} />
      </Field>
      <Field label="Team">
        <TeamSelect value={opening?.team} />
      </Field>
      <Field label="Hours">
        <OptionSelect name="kind" options={JOB_KINDS} value={opening?.kind} />
      </Field>
      <Field label="Where" hint="For example: Lagos, or from anywhere">
        <input name="location" defaultValue={opening?.location} maxLength={120} />
      </Field>
      <Field label="Status">
        <OptionSelect name="status" options={OPENING_STATUSES} value={opening?.status ?? "draft"} />
      </Field>
      <Field label="What they’ll do and what you’re looking for" wide>
        <textarea name="description" rows={8} defaultValue={opening?.description} maxLength={8000} />
      </Field>
    </div>
  );
}

export function HandbookFields({ page }: { page?: Partial<HandbookPage> }) {
  return (
    <div className="fields">
      <Field label="Title">
        <input name="title" defaultValue={page?.title} required maxLength={200} />
      </Field>
      <Field label="Who it’s for" hint="Everyone can read every page.">
        <TeamSelect value={page?.team} empty="The whole company" />
      </Field>
      <Field label="Text" hint="Leave an empty line between paragraphs." wide>
        <textarea name="body" rows={18} defaultValue={page?.body} required maxLength={40000} />
      </Field>
    </div>
  );
}
