"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { type Access, type Area, can } from "@/lib/teams";

/** Links with areas show only to people who have one of them. The pages check again for themselves. */
const GROUPS: [group: string, links: [href: string, label: string, ...areas: Area[]][]][] = [
  [
    "You",
    [
      ["/admin", "My day"],
      ["/admin/tasks", "Tasks"],
      ["/admin/projects", "Projects"],
      ["/admin/hours", "Hours"],
      ["/admin/leave", "Time off"],
      ["/admin/expenses", "Expenses"],
    ],
  ],
  [
    "Clients",
    [
      ["/admin/problems", "Find problems", "leads"],
      ["/admin/find", "Find clients", "leads"],
      ["/admin/gigs", "Find gigs", "leads"],
      ["/admin/leads", "Leads", "leads"],
      ["/admin/agreements", "Agreements", "prices"],
      ["/admin/clients", "Clients", "clients"],
      ["/admin/support", "Support", "support"],
      ["/admin/messages", "Messages", "support", "leads", "people"],
      ["/admin/marketing", "Marketing", "marketing"],
      ["/admin/portfolio", "Portfolio", "marketing"],
      ["/admin/website", "Website", "marketing"],
    ],
  ],
  [
    "Money",
    [
      ["/admin/finance", "Money in and out", "money"],
      ["/admin/payments", "Payments", "money"],
      ["/admin/salaries", "Salaries", "money"],
    ],
  ],
  [
    "Company",
    [
      ["/admin/teams", "Teams"],
      ["/admin/people", "People"],
      ["/admin/handbook", "Handbook"],
      ["/admin/hiring", "Hiring", "people"],
      ["/admin/packages", "Packages", "company"],
      ["/admin/settings", "Settings", "company"],
      ["/admin/activity", "Activity", "company"],
    ],
  ],
];

export function AdminNav({ user }: { user: Access }) {
  const path = usePathname();
  // The menu belongs to the page it was opened on, so following a link closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  return (
    <nav aria-label="Workspace" data-open={open}>
      <button type="button" className="menu" aria-expanded={open} onClick={() => setOpenOn(open ? null : path)}>
        {open ? "Close" : "Menu"}
      </button>
      <div className="groups">
        {GROUPS.map(([group, links]) => {
          const shown = links.filter(([, , ...areas]) => !areas.length || can(user, ...areas));
          if (!shown.length) return null;
          return (
            <section key={group} aria-label={group}>
              <h2>{group}</h2>
              {shown.map(([href, label]) => {
                const here = href === "/admin" ? path === href : path === href || path.startsWith(`${href}/`);
                return (
                  <Link key={href} href={href} aria-current={here ? "page" : undefined}>
                    {label}
                  </Link>
                );
              })}
            </section>
          );
        })}
      </div>
    </nav>
  );
}
