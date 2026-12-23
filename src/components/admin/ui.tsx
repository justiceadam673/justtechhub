import { formatMoney, moneyInput } from "@/lib/money";
import { PLANS, PLAN_IDS, type InstallmentState } from "@/lib/plans";
import type { Person } from "@/lib/staff-types";
import { SOURCES, type Client, type Lead, type Package, type Project } from "@/lib/types";

export function PersonSelect({
  name,
  people,
  value,
  empty = "Nobody yet",
}: {
  name: string;
  people: Pick<Person, "id" | "name">[];
  value?: number | null;
  empty?: string;
}) {
  return (
    <select name={name} defaultValue={value ?? ""}>
      <option value="">{empty}</option>
      {people.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );
}

export function PageTitle({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="page-title">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}

export function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={wide ? "field wide" : "field"}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

const STATE_LABEL: Record<InstallmentState, string> = {
  paid: "Paid",
  overdue: "Overdue",
  due: "Due",
  part_paid: "Part paid",
  upcoming: "Not due yet",
};

export function StateTag({ state }: { state: InstallmentState }) {
  return <span className={`tag tag-${state}`}>{STATE_LABEL[state]}</span>;
}

/** How much of a price has been paid, drawn as one bar. */
export function PaidBar({ paid, total, currency }: { paid: number; total: number; currency: string }) {
  return (
    <div className="paid-bar">
      <div role="img" aria-label={`${formatMoney(paid, currency)} of ${formatMoney(total, currency)} paid`}>
        <i style={{ width: `${total ? Math.min(100, (paid / total) * 100) : 0}%` }} />
      </div>
      <span>
        {formatMoney(paid, currency)} <small>of {formatMoney(total, currency)}</small>
      </span>
    </div>
  );
}

export function PackageSelect({ packages, value }: { packages: Package[]; value?: number | null }) {
  return (
    <select name="package_id" defaultValue={value ?? ""}>
      <option value="">None</option>
      {packages.map((p) => (
        <option key={p.id} value={p.id}>
          {p.name}
        </option>
      ))}
    </select>
  );
}

export function LeadFields({
  lead,
  packages,
  currency,
  people,
  me,
}: {
  lead?: Lead;
  packages: Package[];
  currency: string;
  people: Person[];
  me?: number;
}) {
  return (
    <div className="fields">
      <Field label="Name">
        <input name="name" defaultValue={lead?.name} required maxLength={200} />
      </Field>
      <Field label="Business">
        <input name="business" defaultValue={lead?.business} maxLength={200} />
      </Field>
      <Field label="Email">
        <input name="email" type="email" defaultValue={lead?.email} maxLength={200} />
      </Field>
      <Field label="Phone or WhatsApp">
        <input name="phone" type="tel" defaultValue={lead?.phone} maxLength={40} />
      </Field>
      <Field label="Where they came from">
        <select name="source" defaultValue={lead?.source ?? "Referral"}>
          {SOURCES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </Field>
      <Field label="Package">
        <PackageSelect packages={packages} value={lead?.package_id} />
      </Field>
      <Field label={`Likely value (${currency})`}>
        <input name="value_minor" inputMode="decimal" defaultValue={moneyInput(lead?.value_minor)} />
      </Field>
      <Field label="Their budget, in their words">
        <input name="budget" defaultValue={lead?.budget} maxLength={120} />
      </Field>
      <Field label="Follow up on">
        <input name="next_follow_up" type="date" defaultValue={lead?.next_follow_up ?? ""} />
      </Field>
      <Field label="Looked after by">
        <PersonSelect name="owner_id" people={people} value={lead ? lead.owner_id : me} />
      </Field>
      <Field label="The problem they want solved" wide>
        <textarea name="problem" rows={5} defaultValue={lead?.problem} maxLength={4000} />
      </Field>
    </div>
  );
}

export function ClientFields({ client }: { client?: Client }) {
  return (
    <div className="fields">
      <Field label="Name">
        <input name="name" defaultValue={client?.name} required maxLength={200} />
      </Field>
      <Field label="Business">
        <input name="business" defaultValue={client?.business} maxLength={200} />
      </Field>
      <Field label="Email">
        <input name="email" type="email" defaultValue={client?.email} maxLength={200} />
      </Field>
      <Field label="Phone or WhatsApp">
        <input name="phone" type="tel" defaultValue={client?.phone} maxLength={40} />
      </Field>
      <Field label="Notes" wide>
        <textarea name="notes" rows={4} defaultValue={client?.notes} maxLength={4000} />
      </Field>
    </div>
  );
}

export function ProjectFields({
  project,
  packages,
  currency,
}: {
  project?: Partial<Project>;
  packages: Package[];
  currency: string;
}) {
  return (
    <>
      <Field label="Project name">
        <input name="title" defaultValue={project?.title} required maxLength={200} />
      </Field>
      <Field label="Package">
        <PackageSelect packages={packages} value={project?.package_id} />
      </Field>
      <Field label={`Agreed price (${currency})`}>
        <input name="price_minor" inputMode="decimal" defaultValue={moneyInput(project?.price_minor)} required />
      </Field>
      <Field label="Payment plan">
        <select name="plan" defaultValue={project?.plan ?? "70_30"}>
          {PLAN_IDS.map((id) => (
            <option key={id} value={id}>
              {PLANS[id].name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Deadline">
        <input name="deadline" type="date" defaultValue={project?.deadline ?? ""} />
      </Field>
      <Field label="What we agreed to build" wide>
        <textarea name="summary" rows={5} defaultValue={project?.summary} maxLength={8000} />
      </Field>
      <Field label="Code">
        <input name="repo_url" type="url" defaultValue={project?.repo_url} placeholder="https://github.com/…" maxLength={500} />
      </Field>
      <Field label="Preview">
        <input name="preview_url" type="url" defaultValue={project?.preview_url} placeholder="https://" maxLength={500} />
      </Field>
      <Field label="Live address">
        <input name="live_url" type="url" defaultValue={project?.live_url} placeholder="https://" maxLength={500} />
      </Field>
    </>
  );
}
