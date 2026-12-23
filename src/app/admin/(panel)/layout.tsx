import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { AdminNav } from "@/components/admin/AdminNav";
import { requireUser } from "@/lib/auth";
import { signOut } from "../actions";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Justtechhub admin" } };

export default async function PanelLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireUser();
  return (
    <div className="admin">
      <aside>
        <Link href="/admin">
          <Logo />
        </Link>
        <AdminNav />
        <form action={signOut}>
          <span>{user.email}</span>
          <button>Sign out</button>
        </form>
      </aside>
      <main>{children}</main>
    </div>
  );
}
