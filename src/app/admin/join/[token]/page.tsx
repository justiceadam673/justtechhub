import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Logo } from "@/components/Logo";
import { PasswordField } from "@/components/admin/PasswordField";
import { readInvite } from "@/lib/auth";
import { join } from "../../people-actions";

// The address holds the invitation, so it must not be passed on to other sites.
export const metadata: Metadata = { title: "Choose a password", referrer: "no-referrer" };

export default async function JoinPage({ params }: PageProps<"/admin/join/[token]">) {
  const { token } = await params;
  const person = await readInvite(token);
  return (
    <main className="login">
      <Logo />
      {person ? (
        <>
          <div>
            <h1>{person.joined ? "Choose a new password" : `Welcome${person.name && `, ${person.name.split(" ")[0]}`}`}</h1>
            <p>{!person.joined && "Choose a password. "}You’ll sign in with {person.email}.</p>
          </div>
          <ActionForm action={join.bind(null, token)} submit="Save and go in" pendingLabel="Saving…">
            <input type="hidden" name="email" autoComplete="username" value={person.email} readOnly />
            <PasswordField label="Password" hint="At least 10 characters." name="password" autoComplete="new-password" required minLength={10} />
            <PasswordField label="Password again" name="again" autoComplete="new-password" required minLength={10} />
          </ActionForm>
        </>
      ) : (
        <div>
          <h1>This link has run out</h1>
          <p>
            Each link works once and for a limited time. <Link href="/admin/forgot">Get a new one by email</Link>, or ask the person who
            sent it.
          </p>
        </div>
      )}
    </main>
  );
}
