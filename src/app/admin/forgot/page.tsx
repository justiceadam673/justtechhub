import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Logo } from "@/components/Logo";
import { Field } from "@/components/admin/ui";
import { forgotPassword } from "../actions";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPage() {
  return (
    <main className="login">
      <Logo />
      <div>
        <h1>Forgot password?</h1>
        <p>Type the email you sign in with. You’ll get a link to choose a new password.</p>
      </div>
      <ActionForm action={forgotPassword} submit="Email me a link" pendingLabel="Sending…">
        <Field label="Email">
          <input name="email" type="email" autoComplete="username" required />
        </Field>
      </ActionForm>
      <p>
        <Link href="/admin/login">Back to sign in</Link>
      </p>
    </main>
  );
}
