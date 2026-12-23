"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";

export type ActionResult = { ok?: string; error?: string } | null;

/** A form that reports the result of its server action and keeps what was typed when there is an error. */
export function ActionForm({
  action,
  submit,
  pendingLabel = "Saving…",
  className = "",
  resetOnSuccess = false,
  confirm: question,
  buttonClass = "button",
  children,
}: {
  action: (previous: ActionResult, data: FormData) => Promise<ActionResult>;
  submit: string;
  pendingLabel?: string;
  className?: string;
  resetOnSuccess?: boolean;
  confirm?: string;
  buttonClass?: string;
  children?: React.ReactNode;
}) {
  const [result, dispatch, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && result?.ok) form.current?.reset();
  }, [result, resetOnSuccess]);
  return (
    <form
      ref={form}
      action={dispatch}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (question && !window.confirm(question)) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {children}
      <div className="form-end">
        <button className={buttonClass} disabled={pending}>
          {pending ? pendingLabel : submit}
        </button>
        <p role="status" className={result?.error ? "form-error" : "form-ok"}>
          {!pending && (result?.error ?? result?.ok)}
        </p>
      </div>
    </form>
  );
}
