"use client";

/** A choice that saves as soon as it changes. The action reads it as "value". */
export function AutoSelect({
  action,
  value,
  options,
  label,
}: {
  action: (data: FormData) => Promise<void>;
  value: string;
  options: Record<string, string>;
  label: string;
}) {
  return (
    <form action={action}>
      <select key={value} name="value" aria-label={label} defaultValue={value} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
        {Object.entries(options).map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </form>
  );
}
