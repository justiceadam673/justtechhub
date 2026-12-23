import { connection } from "next/server";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { getSettings } from "@/lib/data";
import { hasDatabase } from "@/lib/db";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  await connection();
  const settings = await getSettings();
  return (
    <>
      <a href="#top" className="skip">
        Skip to the page
      </a>
      <SiteHeader />
      <main id="top">{children}</main>
      <SiteFooter settings={settings} canJoin={hasDatabase()} />
    </>
  );
}
