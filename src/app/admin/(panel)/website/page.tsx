import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { type Content, KIND_IDS, KINDS, type Kind } from "@/lib/content-kinds";
import { getAllContent } from "@/lib/site-content";
import { deleteContent, saveContent } from "../../website-actions";

export const metadata: Metadata = { title: "Website" };

function ContentForm({ kind, item, next }: { kind: Kind; item?: Content; next: number }) {
  const shape: { title: string; detail?: string; body?: string; link?: string; one: string } = KINDS[kind];
  const long = kind === "guide" || kind === "news";
  return (
    <ActionForm action={saveContent.bind(null, kind, item?.id ?? null)} submit={item ? "Save" : `Add ${shape.one}`} resetOnSuccess={!item}>
      <div className="fields">
        <Field label={shape.title} wide>
          <input name="title" defaultValue={item?.title} required maxLength={200} />
        </Field>
        {shape.detail && (
          <Field label={shape.detail} wide>
            <input name="detail" defaultValue={item?.detail} maxLength={300} />
          </Field>
        )}
        {shape.body && (
          <Field label={shape.body} wide>
            <textarea name="body" rows={long ? 16 : 4} defaultValue={item?.body} maxLength={20000} />
          </Field>
        )}
        {shape.link && (
          <Field label={shape.link} hint="Starts with https://. You can leave it empty.">
            <input name="link" type="url" defaultValue={item?.link} maxLength={400} />
          </Field>
        )}
        <Field label="Position in the list">
          <input name="sort" type="number" min={0} max={999} defaultValue={item?.sort ?? next} required />
        </Field>
        <div className="checks wide">
          <label>
            <input type="checkbox" name="published" defaultChecked={item?.published ?? true} /> Show on the website
          </label>
        </div>
      </div>
    </ActionForm>
  );
}

export default async function WebsitePage({ searchParams }: PageProps<"/admin/website">) {
  await requireUser("marketing");
  const { kind: asked } = await searchParams;
  const kind = KIND_IDS.find((k) => k === asked) ?? "review";
  const items = await getAllContent(kind);
  const next = Math.max(0, ...items.map((i) => i.sort)) + 1;
  const shape = KINDS[kind];
  return (
    <>
      <PageTitle title="Website" sub="What you add here shows on the website straight away. A section with nothing in it stays hidden." />
      <div role="navigation" className="page-actions" aria-label="Website sections">
        {KIND_IDS.map((k) => (
          <Link key={k} href={`/admin/website?kind=${k}`} className={k === kind ? "button" : "button quiet"} aria-current={k === kind ? "page" : undefined}>
            {KINDS[k].name}
          </Link>
        ))}
      </div>
      <h2>{shape.name}</h2>
      <p className="notice">
        {shape.where} {shape.note}
      </p>
      {items.map((item) => (
        <details className="card package-edit" key={item.id}>
          <summary>
            <strong>{item.title}</strong>
            {!item.published && <span className="tag tag-upcoming">{kind === "faq" && !item.body ? "Needs your answer" : "Hidden"}</span>}
          </summary>
          <ContentForm kind={kind} item={item} next={next} />
          <ActionForm
            action={deleteContent.bind(null, item.id)}
            submit="Delete"
            pendingLabel="Deleting…"
            buttonClass="link-danger"
            confirm={`Delete “${item.title}”? This can’t be undone.`}
          />
        </details>
      ))}
      <details className="card package-edit" key={`new-${kind}`}>
        <summary>
          <strong>Add a {shape.one}</strong>
        </summary>
        <ContentForm kind={kind} next={next} />
      </details>
    </>
  );
}
