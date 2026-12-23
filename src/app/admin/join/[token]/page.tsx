import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { Logo } from "@/components/Logo";
import { Field } from "@/components/admin/ui";
import { readInvite } from "@/lib/auth";
import { join } from "../../people-actions";

// The address holds the invitation, so it must not be passed on to other sites.
export const metadata: Metadata = { title: "Welcome", referrer: "no-referrer" };

export default async function JoinPage({ params }: PageProps<"/admin/join/[token]">) {
  const { token } = await params;
  const person = await readInvite(token);
  return (
    <main className="login">
      <Logo />
      {person ? (
        <>
          <div>
            <h1>Welcome{person.name && `, ${person.name.split(" ")[0]}`}</h1>
            <p>Choose a password. You’ll sign in with {person.email}.</p>
          </div>
          <ActionForm action={join.bind(null, token)} submit="Save and go in" pendingLabel="Saving…">
            <input type="hidden" name="email" autoComplete="username" value={person.email} readOnly />
            <Field label="Password" hint="At least 10 characters.">
              <input name="password" type="password" autoComplete="new-password" required minLength={10} />
            </Field>
            <Field label="Password again">
              <input name="again" type="password" autoComplete="new-password" required minLength={10} />
            </Field>
          </ActionForm>
        </>
      ) : (
        <div>
          <h1>This link has run out</h1>
          <p>Each link works once, for 7 days. Ask the person who sent it for a new one.</p>
        </div>
      )}
    </main>
  );
}
