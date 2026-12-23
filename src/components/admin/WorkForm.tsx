import { saveWork } from "@/app/admin/portfolio-actions";
import { ActionForm } from "@/components/ActionForm";
import type { Work } from "@/lib/work";
import { PictureField } from "./PictureField";
import { Field } from "./ui";

/** Adds a project to the portfolio, or changes one. `from` is the client project a new one starts with. */
export function WorkForm({ work, from }: { work?: Work; from?: { id: number; title: string; live_url: string } }) {
  return (
    <ActionForm action={saveWork.bind(null, work?.id ?? null, from?.id ?? null)} submit={work ? "Save" : "Add project"} className="card">
      <div className="fields">
        <PictureField pictures={work?.pictures ?? []} />
        <Field label="Project name">
          <input name="name" defaultValue={work?.name ?? from?.title.slice(0, 120)} required maxLength={120} />
        </Field>
        <Field label="What it is, in a few words">
          <input name="what" defaultValue={work?.what} placeholder="Phone and gadget shop" maxLength={160} />
        </Field>
        <Field label="Link to open it" hint="Starts with https://. Leave it empty if people can’t open it." wide>
          <input name="url" type="url" defaultValue={work?.url ?? from?.live_url} placeholder="https://" maxLength={500} />
        </Field>
        <Field label="What it does" hint="One thing on each line. Three is a good number." wide>
          <textarea name="does" rows={4} defaultValue={work?.does} maxLength={2000} />
        </Field>
        <Field label="The story" hint="The problem, what you built and what changed. You can leave it empty. Start a line with ## for a heading, or with - for a list." wide>
          <textarea name="story" rows={8} defaultValue={work?.story} maxLength={10000} />
        </Field>
        <div className="checks wide">
          <label>
            <input type="checkbox" name="published" defaultChecked={work?.published ?? !from} /> Show on the website
          </label>
          <label>
            <input type="checkbox" name="home" defaultChecked={work?.home ?? false} /> Also show in the row on the home page
          </label>
        </div>
      </div>
    </ActionForm>
  );
}
