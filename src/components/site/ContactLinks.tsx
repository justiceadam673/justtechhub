import type { Settings } from "@/lib/types";

/** Every way to reach the company that has been filled in under Settings. */
export function ContactLinks({ settings }: { settings: Settings }) {
  const whatsapp = settings.whatsapp.replace(/\D/g, "");
  if (!settings.email && !settings.phone && !whatsapp) return null;
  return (
    <ul className="contact">
      {settings.email && (
        <li>
          <a href={`mailto:${settings.email}`}>{settings.email}</a>
        </li>
      )}
      {settings.phone && (
        <li>
          <a href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`}>{settings.phone}</a>
        </li>
      )}
      {whatsapp && (
        <li>
          <a href={`https://wa.me/${whatsapp}`}>Message us on WhatsApp</a>
        </li>
      )}
    </ul>
  );
}
