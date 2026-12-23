import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { PageTitle } from "@/components/admin/ui";
import { WorkForm } from "@/components/admin/WorkForm";
import { requireUser } from "@/lib/auth";
import { getWorkById } from "@/lib/work-data";
import { deleteWork } from "../../../portfolio-actions";

export const metadata: Metadata = { title: "Portfolio project" };

export default async function EditWorkPage({ params }: PageProps<"/admin/portfolio/[id]">) {
  await requireUser("marketing");
  const id = Number((await params).id);
  const work = Number.isInteger(id) ? await getWorkById(id) : undefined;
  if (!work) notFound();
  return (
    <>
      <PageTitle title={work.name} sub={<Link href="/admin/portfolio">Portfolio</Link>}>
        {work.published && (
          <Link className="button quiet" href={`/work/${work.slug}`} target="_blank">
            See it on the website
          </Link>
        )}
      </PageTitle>
      <WorkForm work={work} />
      <ActionForm
        action={deleteWork.bind(null, id)}
        submit="Delete from portfolio"
        pendingLabel="Deleting…"
        buttonClass="link-danger"
        confirm={`Delete “${work.name}” and its pictures from the portfolio? This can’t be undone.`}
      />
    </>
  );
}
