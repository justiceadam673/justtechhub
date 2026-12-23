import Link from "next/link";
import type { ProjectRow } from "@/lib/data";
import { formatDate } from "@/lib/dates";
import { PROJECT_STATUS_LABEL } from "@/lib/types";
import { PaidBar } from "./ui";

export function ProjectTable({ projects, currency }: { projects: ProjectRow[]; currency: string }) {
  return (
    <div className="sheet">
      <table>
        <thead>
          <tr>
            <th>Project</th>
            <th>Status</th>
            <th>Deadline</th>
            <th>Paid</th>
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
              <td>
                <PaidBar paid={p.paid_minor} total={p.price_minor} currency={currency} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
