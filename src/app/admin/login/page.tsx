import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { Logo } from "@/components/Logo";
import { PasswordField } from "@/components/admin/PasswordField";
import { Field } from "@/components/admin/ui";
import { currentUser } from "@/lib/auth";
import { hasDatabase } from "@/lib/db";
import { signIn } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await currentUser()) redirect("/admin");
  return (
    <main className="login">
      <Logo />
      {hasDatabase() ? (
        <>
          <ActionForm action={signIn} submit="Sign in" pendingLabel="Signing in…">
            <Field label="Email">
              <input name="email" type="email" autoComplete="username" required />
            </Field>
            <PasswordField label="Password" name="password" autoComplete="current-password" required />
          </ActionForm>
          <p>
            <Link href="/admin/forgot">Forgot password?</Link>
          </p>
        </>
      ) : (
        <p>
          No database is connected yet. In Vercel, open this project’s Storage tab, create a Neon Postgres database, add ADMIN_EMAIL
          and ADMIN_PASSWORD under Environment Variables, then redeploy.
        </p>
      )}
    </main>
  );
}
