"use client";

import { useId, useState } from "react";

/** A password box with an eye that shows or hides what was typed. */
export function PasswordField({ label, hint, ...input }: { label: string; hint?: string } & Omit<React.ComponentProps<"input">, "type" | "id">) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password">
        <input {...input} id={id} type={shown ? "text" : "password"} autoCapitalize="none" spellCheck={false} aria-describedby={hint && `${id}-hint`} />
        <button type="button" aria-label={shown ? "Hide password" : "Show password"} aria-controls={id} onClick={() => setShown(!shown)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
            <circle cx="12" cy="12" r="3" />
            {shown && <path d="m4 4 16 16" />}
          </svg>
        </button>
      </div>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}
