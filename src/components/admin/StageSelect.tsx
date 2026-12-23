"use client";

import { STAGES, STAGE_LABEL, type Stage } from "@/lib/types";

/** Moves a lead as soon as a new stage is picked. */
export function StageSelect({ action, stage, name }: { action: (data: FormData) => Promise<void>; stage: Stage; name: string }) {
  return (
    <form action={action}>
      <select
        key={stage}
        name="stage"
        aria-label={`Stage for ${name}`}
        defaultValue={stage}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {STAGES.map((s) => (
          <option key={s} value={s}>
            {STAGE_LABEL[s]}
          </option>
        ))}
      </select>
    </form>
  );
}
