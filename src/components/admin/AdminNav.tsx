"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/admin", "Today"],
  ["/admin/find", "Find clients"],
  ["/admin/leads", "Leads"],
  ["/admin/clients", "Clients"],
  ["/admin/projects", "Projects"],
  ["/admin/payments", "Payments"],
  ["/admin/packages", "Packages"],
  ["/admin/website", "Website"],
  ["/admin/messages", "Messages"],
  ["/admin/settings", "Settings"],
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Admin">
      {LINKS.map(([href, label]) => {
        const here = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={here ? "page" : undefined}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
