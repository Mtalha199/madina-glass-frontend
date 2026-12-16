import Link from "next/link";
import { COMPANY, NAV_LINKS, PHONE_LINK, SERVICES, WHATSAPP_LINK } from "@/components/site/content";
import { PhoneIcon, PinIcon, WhatsAppIcon } from "@/components/site/ui";

export default function PublicFooter() {
  return (
    <footer className="w-full bg-brand-950 text-brand-100">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr] lg:px-8">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-white p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/logo/madina-mark.png" alt="" className="h-full w-full object-contain" />
            </span>
            <div className="leading-tight">
              <p className="text-lg font-bold text-white">{COMPANY.name}</p>
              <p className="text-sm text-brand-200">{COMPANY.subtitle}</p>
            </div>
          </div>
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-brand-200">{COMPANY.tagline}</p>
        </div>

        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-white">Pages</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {NAV_LINKS.map((l) => <li key={l.href}><Link href={l.href} className="hover:text-white">{l.label}</Link></li>)}
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-white">Services</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            {SERVICES.map((s) => <li key={s.key}><Link href={`/services#${s.key}`} className="hover:text-white">{s.title}</Link></li>)}
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-white">Visit or call</p>
          <ul className="mt-4 space-y-3 text-sm">
            <li className="flex gap-2.5"><span className="mt-0.5 shrink-0 text-brand-300"><PinIcon size={18} /></span>{COMPANY.address}</li>
            <li><a href={PHONE_LINK} className="flex items-center gap-2.5 hover:text-white"><span className="text-brand-300"><PhoneIcon size={18} /></span>{COMPANY.phone}</a></li>
            <li><a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 hover:text-white"><span className="text-brand-300"><WhatsAppIcon size={18} /></span>WhatsApp {COMPANY.phone}</a></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-5 text-xs text-brand-200 sm:flex-row sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} {COMPANY.fullName}. All rights reserved.</span>
          <div className="flex gap-5">
            <Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link>
            <Link href="/terms-and-conditions" className="hover:text-white">Terms & Conditions</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
