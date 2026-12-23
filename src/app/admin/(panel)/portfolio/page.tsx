import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageTitle } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { getVisibleProjects } from "@/lib/staff-data";
import { getAllWork } from "@/lib/work-data";
import { moveWork } from "../../portfolio-actions";

export const metadata: Metadata = { title: "Portfolio" };

export default async function PortfolioPage() {
  const user = await requireUser("marketing");
  const [works, projects] = await Promise.all([getAllWork(), getVisibleProjects(user)]);
  const finished = projects.filter((p) => p.status === "completed" && !works.some((w) => w.project_id === p.id));
  return (
    <>
      <PageTitle title="Portfolio" sub="Projects you have built, in the order visitors see them.">
        <Link className="button quiet" href="/work" target="_blank">
          See it on the website
        </Link>
        <Link className="button" href="/admin/portfolio/new">
          Add a project
        </Link>
      </PageTitle>

      {works.length ? (
        <ul className="rows works">
          {works.map((w, i) => (
            <li key={w.id}>
              {w.pictures[0] ? <Image src={w.pictures[0].src} alt="" width={w.pictures[0].width} height={w.pictures[0].height} sizes="96px" /> : <i />}
              <Link href={`/admin/portfolio/${w.id}`}>
                <strong>{w.name}</strong>
                <span>{w.what}</span>
              </Link>
              <div>
                {w.home && w.published && <span className="tag tag-in_progress">Home page</span>}
                <span className={w.published ? "tag tag-completed" : "tag"}>{w.published ? "On the website" : "Hidden"}</span>
                <form action={moveWork.bind(null, w.id, -1)}>
                  <button disabled={i === 0} aria-label={`Move ${w.name} up`}>
                    ↑
                  </button>
                </form>
                <form action={moveWork.bind(null, w.id, 1)}>
                  <button disabled={i === works.length - 1} aria-label={`Move ${w.name} down`}>
                    ↓
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Nothing here yet. Add the first project you want people to see.</p>
      )}

      {finished.length > 0 && (
        <>
          <h2>Finished for clients, not in the portfolio</h2>
          <ul className="rows">
            {finished.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/projects/${p.id}`}>
                  <strong>{p.title}</strong>
                  <span>{p.client_business || p.client_name}</span>
                </Link>
                <Link className="button quiet" href={`/admin/portfolio/new?project=${p.id}`}>
                  Add to portfolio
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
