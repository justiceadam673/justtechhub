import Link from "next/link";

const TABS = [
  ["/admin/gigs", "Posted work"],
  ["/admin/gigs/sites", "Websites to improve"],
] as const;

export function GigTabs({ here }: { here: (typeof TABS)[number][0] }) {
  return (
    <div className="gig-tabs" role="group" aria-label="Kinds of work">
      {TABS.map(([href, label]) => (
        <Link key={href} className="button quiet" href={href} aria-current={href === here ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </div>
  );
}
