"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";

/** `link` is a path on this site for the person to copy and send to someone. */
export type ActionResult = { ok?: string; error?: string; link?: string } | null;

function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  const url = new URL(path, window.location.origin).href;
  return (
    <div className="copy-link">
      <input readOnly value={url} aria-label="Link to send" onFocus={(e) => e.currentTarget.select()} />
      <button
        type="button"
        className="button quiet"
        onClick={() =>
          navigator.clipboard.writeText(url).then(
            () => setCopied(true),
            () => {}, // the link stays selectable by hand
          )
        }
      >
        {copied ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}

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
      {!pending && result?.link && <CopyLink key={result.link} path={result.link} />}
    </form>
  );
}
