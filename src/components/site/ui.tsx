import Link from "next/link";
import React from "react";
import { DoorArt, GlassSheetsArt, JaliArt, PartitionArt, ShopFrontArt, SlidingWindowArt } from "./illustrations";
import { COMPANY, PHONE_LINK, SERVICES, WHATSAPP_LINK, whatsappWith, type ServiceKey } from "./content";

// Shared building blocks for the public website pages.

const icon = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
export const PhoneIcon = ({ size = 20 }: { size?: number }) => <svg {...icon} width={size} height={size}><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" /></svg>;
export const PinIcon = ({ size = 20 }: { size?: number }) => <svg {...icon} width={size} height={size}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></svg>;
export const CheckIcon = ({ size = 18 }: { size?: number }) => <svg {...icon} width={size} height={size}><path d="M20 6 9 17l-5-5" /></svg>;
export const ArrowIcon = ({ size = 18 }: { size?: number }) => <svg {...icon} width={size} height={size}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export const WhatsAppIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.7 11.7 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
  </svg>
);

export const SERVICE_ART: Record<ServiceKey, React.ComponentType<{ className?: string }>> = {
  sliding: SlidingWindowArt,
  doors: DoorArt,
  glass: GlassSheetsArt,
  shopfront: ShopFrontArt,
  jali: JaliArt,
  partition: PartitionArt,
};

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}

export function Eyebrow({ children, light = false }: { children: React.ReactNode; light?: boolean }) {
  return <p className={`text-xs font-bold uppercase tracking-[0.18em] ${light ? "text-brand-200" : "text-brand-500"}`}>{children}</p>;
}

export function SectionHeading({ eyebrow, title, text, center = false }: { eyebrow?: string; title: string; text?: string; center?: boolean }) {
  return (
    <div className={`max-w-2xl ${center ? "mx-auto text-center" : ""}`}>
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="mt-3 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">{title}</h2>
      {text && <p className="mt-4 text-base leading-relaxed text-gray-600 sm:text-lg">{text}</p>}
    </div>
  );
}

export const buttonPrimary = "inline-flex items-center justify-center gap-2 rounded-xl bg-brand-500 px-6 py-3.5 text-sm font-semibold text-white shadow-theme-md transition hover:bg-brand-600";
export const buttonLight = "inline-flex items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-6 py-3.5 text-sm font-semibold text-gray-800 shadow-theme-xs transition hover:bg-gray-50";
export const buttonWhatsApp = "inline-flex items-center justify-center gap-2 rounded-xl bg-[#1FAF38] px-6 py-3.5 text-sm font-semibold text-white shadow-theme-md transition hover:bg-[#189a30]";

/** Navy header band used at the top of inner pages. */
export function PageHero({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return (
    <section className="relative overflow-hidden bg-brand-900">
      <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "48px 48px" }} />
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-500 opacity-40 blur-3xl" />
      <Container className="relative py-16 sm:py-20">
        <Eyebrow light>{eyebrow}</Eyebrow>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-5xl">{title}</h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-brand-100 sm:text-lg">{text}</p>
      </Container>
    </section>
  );
}

export function ServiceCard({ serviceKey, title, text, href = "/services" }: { serviceKey: ServiceKey; title: string; text: string; href?: string }) {
  const Art = SERVICE_ART[serviceKey];
  return (
    <Link href={href} className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white transition hover:-translate-y-1 hover:border-brand-200 hover:shadow-theme-lg">
      <div className="flex h-44 items-center justify-center bg-gradient-to-br from-brand-25 to-brand-50 p-6">
        <Art className="h-full w-auto transition duration-300 group-hover:scale-105" />
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-gray-600">{text}</p>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-500">Learn more <ArrowIcon size={16} /></span>
      </div>
    </Link>
  );
}

export function ServicesGrid({ limit }: { limit?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {SERVICES.slice(0, limit).map((s) => <ServiceCard key={s.key} serviceKey={s.key} title={s.title} text={s.short} href={`/services#${s.key}`} />)}
    </div>
  );
}

/** "Get a free quotation" band with call and WhatsApp buttons. */
export function QuoteBand() {
  return (
    <section className="bg-white py-16 sm:py-20">
      <Container>
        <div className="relative overflow-hidden rounded-3xl bg-brand-500 px-6 py-12 sm:px-12 lg:flex lg:items-center lg:justify-between lg:gap-10">
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-brand-400 opacity-30 blur-3xl" />
          <div className="relative max-w-xl">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Get a free quotation today</h2>
            <p className="mt-3 text-base leading-relaxed text-brand-100">Send us your window and door sizes. We will tell you the exact price, with no hidden charges.</p>
          </div>
          <div className="relative mt-8 flex flex-col gap-3 sm:flex-row lg:mt-0 lg:shrink-0">
            <a href={whatsappWith("Assalam o Alaikum, I would like a quotation for glass / aluminium work.")} target="_blank" rel="noopener noreferrer" className={buttonWhatsApp}><WhatsAppIcon />WhatsApp us</a>
            <a href={PHONE_LINK} className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-brand-600 transition hover:bg-brand-25"><PhoneIcon size={18} />{COMPANY.phone}</a>
          </div>
        </div>
      </Container>
    </section>
  );
}

export { WHATSAPP_LINK };
