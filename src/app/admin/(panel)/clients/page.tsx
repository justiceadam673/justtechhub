import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle, PaidBar } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getClients, getSettings } from "@/lib/data";
import { can } from "@/lib/teams";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage() {
  const prices = can(await requireUser("clients"), "prices");
  const [clients, { currency }] = await Promise.all([getClients(), getSettings()]);
  return (
    <>
      <PageTitle title="Clients">
        <Link className="button" href="/admin/clients/new">
          Add a client
        </Link>
      </PageTitle>
      {clients.length ? (
        <div className="sheet">
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th>Contact</th>
                <th>Projects</th>
                {prices && <th>Paid</th>}
              </tr>
            </thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/admin/clients/${c.id}`}>{c.name}</Link>
                    <small>{c.business}</small>
                  </td>
                  <td>
                    {c.email}
                    <small>{c.phone}</small>
                  </td>
                  <td>{c.projects}</td>
                  {prices && <td>{c.agreed > 0 && <PaidBar paid={c.paid} total={c.agreed} currency={currency} />}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="empty">No clients yet. When you win a lead, it becomes a client here.</p>
      )}
    </>
  );
}
