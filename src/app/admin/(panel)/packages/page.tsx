import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { Field, PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getPackages, getSettings } from "@/lib/data";
import { formatMoney, moneyInput } from "@/lib/money";
import type { Package } from "@/lib/types";
import { deletePackage, savePackage } from "../../actions";

export const metadata: Metadata = { title: "Packages" };

function PackageForm({ item, currency, next }: { item?: Package; currency: string; next: number }) {
  return (
    <ActionForm action={savePackage.bind(null, item?.id ?? null)} submit={item ? "Save" : "Add package"} resetOnSuccess={!item}>
      <div className="fields">
        <Field label="Name">
          <input name="name" defaultValue={item?.name} required maxLength={60} />
        </Field>
        <Field label={`Price (${currency})`} hint="Leave empty to show “Price on request”.">
          <input name="price_minor" inputMode="decimal" defaultValue={moneyInput(item?.price_minor)} />
        </Field>
        <Field label="Delivery time" hint="For example: Ready in 2 weeks">
          <input name="delivery" defaultValue={item?.delivery} maxLength={80} />
        </Field>
        <Field label="Position on the page">
          <input name="sort" type="number" min={0} max={999} defaultValue={item?.sort ?? next} required />
        </Field>
        <Field label="One-line description" wide>
          <input name="tagline" defaultValue={item?.tagline} maxLength={240} />
        </Field>
        <Field label="What’s included, one per line" wide>
          <textarea name="features" rows={5} defaultValue={item?.features} maxLength={2000} />
        </Field>
        <div className="checks wide">
          <label>
            <input type="checkbox" name="price_from" defaultChecked={item?.price_from} /> Show “From” before the price
          </label>
          <label>
            <input type="checkbox" name="published" defaultChecked={item?.published ?? true} /> Show on the website
          </label>
          <label>
            <input type="checkbox" name="is_placeholder" defaultChecked={item?.is_placeholder} /> Label as a placeholder
          </label>
        </div>
      </div>
    </ActionForm>
  );
}

export default async function PackagesPage() {
  await requireUser("company");
  const [packages, { currency }] = await Promise.all([getPackages(), getSettings()]);
  const next = Math.max(0, ...packages.map((p) => p.sort)) + 1;
  return (
    <>
      <PageTitle title="Packages" sub="Changes show on the website straight away." />
      {packages.map((p) => (
        <details className="card package-edit" key={p.id}>
          <summary>
            <strong>{p.name}</strong>
            <span>{p.price_minor == null ? "Price on request" : formatMoney(p.price_minor, currency)}</span>
            {p.is_placeholder && <span className="tag tag-due">Placeholder</span>}
            {!p.published && <span className="tag tag-upcoming">Hidden</span>}
          </summary>
          <PackageForm item={p} currency={currency} next={next} />
          <ActionForm
            action={deletePackage.bind(null, p.id)}
            submit="Delete this package"
            pendingLabel="Deleting…"
            buttonClass="link-danger"
            confirm={`Delete the ${p.name} package? This can’t be undone.`}
          />
        </details>
      ))}
      <details className="card package-edit">
        <summary>
          <strong>Add a package</strong>
        </summary>
        <PackageForm currency={currency} next={next} />
      </details>
    </>
  );
}
