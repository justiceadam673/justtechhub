import Link from "next/link";
import { joinList } from "@/app/(site)/actions";
import { ActionForm } from "@/components/ActionForm";
import { PAGES, SERVICES } from "@/lib/offer";
import type { Settings } from "@/lib/types";
import { ContactLinks } from "./ContactLinks";
import { StretchWord } from "./StretchWord";

const GROUPS = ["What we do", "Company", "Help", "Legal"] as const;

export function SiteFooter({ settings, canJoin }: { settings: Settings; canJoin: boolean }) {
  return (
    <footer className="site-foot">
      <div className="foot-grid">
        <nav aria-label="Footer">
          {GROUPS.map((group) => (
            <div key={group}>
              <h2>{group}</h2>
              <ul>
                {PAGES.filter((p) => p.group === group).map((p) => (
                  <li key={p.href}>
                    <Link href={p.href}>{p.name}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <h2>Services</h2>
            <ul>
              {SERVICES.map((s) => (
                <li key={s.id}>
                  <Link href={`/services#${s.id}`}>{s.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        </nav>
        {(canJoin || settings.email || settings.phone || settings.whatsapp) && (
          <div className="foot-side">
            <ContactLinks settings={settings} />
            {canJoin && (
              <ActionForm action={joinList} submit="Send me new guides" pendingLabel="Adding you…" resetOnSuccess>
                <label>
                  Your email
                  <input name="email" type="email" autoComplete="email" required maxLength={200} />
                </label>
                <label className="trap" aria-hidden="true">
                  Website
                  <input name="website" tabIndex={-1} autoComplete="off" />
                </label>
              </ActionForm>
            )}
          </div>
        )}
      </div>
      <StretchWord word="justtechhub" />
      <p>
        © {new Date().getFullYear()} {settings.company_name}
      </p>
    </footer>
  );
}
