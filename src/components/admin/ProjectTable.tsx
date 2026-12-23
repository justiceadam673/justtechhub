import Link from "next/link";
import type { ProjectRow } from "@/lib/data";
import type { VisibleProject } from "@/lib/staff-data";
import { formatDate } from "@/lib/dates";
import { PROJECT_STATUS_LABEL } from "@/lib/types";
import { PaidBar } from "./ui";

/** Shows what has been paid only when given a currency, for people who may see prices. */
export function ProjectTable({ projects, currency }: { projects: (ProjectRow | VisibleProject)[]; currency?: string }) {
  return (
    <div className="sheet">
      <table>
        <thead>
          <tr>
            <th>Project</th>
            <th>Status</th>
            <th>Deadline</th>
            {currency && <th>Paid</th>}
          </tr>
        </thead>
        <tbody>
          {projects.map((p) => (
            <tr key={p.id}>
              <td>
                <Link href={`/admin/projects/${p.id}`}>{p.title}</Link>
                <small>{p.client_business || p.client_name}</small>
              </td>
              <td>
                <span className={`tag tag-${p.status}`}>{PROJECT_STATUS_LABEL[p.status]}</span>
              </td>
              <td>{p.deadline ? formatDate(p.deadline) : "None"}</td>
              {currency && "paid_minor" in p && (
                <td>
                  <PaidBar paid={p.paid_minor} total={p.price_minor} currency={currency} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
