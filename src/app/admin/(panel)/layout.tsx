import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { AdminNav } from "@/components/admin/AdminNav";
import { requireUser } from "@/lib/auth";
import { signOut } from "../actions";

export const metadata: Metadata = { title: { default: "Workspace", template: "%s | Justtechhub workspace" } };

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser();
  return (
    <div className="admin">
      <aside>
        <Link href="/admin">
          <Logo />
        </Link>
        <AdminNav user={{ id: user.id, teams: user.teams }} />
        <form action={signOut}>
          <Link href="/admin/account">{user.name}</Link>
          <button>Sign out</button>
        </form>
      </aside>
      <main>{children}</main>
    </div>
  );
}
