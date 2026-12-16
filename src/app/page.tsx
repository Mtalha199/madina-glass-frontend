import Link from "next/link";
import { Metadata } from "next";
import { HeroArt } from "@/components/site/illustrations";
import { COMPANY, MAP_QUERY, PHONE_LINK, REASONS, STEPS, whatsappWith } from "@/components/site/content";
import {
  ArrowIcon, CheckIcon, Container, Eyebrow, PhoneIcon, PinIcon, QuoteBand, SectionHeading, ServicesGrid,
  WhatsAppIcon, buttonLight, buttonPrimary, buttonWhatsApp,
} from "@/components/site/ui";

export const metadata: Metadata = {
  title: `${COMPANY.fullName} | Mandi Bahauddin`,
  description: "Aluminium windows, doors, shop fronts, glass cutting and fitting in Mandi Bahauddin. Exact quotations from your sizes.",
};

const HIGHLIGHTS = ["Exact price from your sizes", "Glass and aluminium in one shop", "Fitting by our own team"];

export default function HomePage() {
  return (
    <div className="w-full overflow-x-hidden bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-25 to-white">
        <div className="pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: "radial-gradient(var(--color-brand-100) 1px, transparent 1px)", backgroundSize: "22px 22px", maskImage: "linear-gradient(to bottom, black, transparent 80%)" }} />
        <Container className="relative grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-2 lg:py-24">
          <div>
            <Eyebrow>{COMPANY.subtitle} · Mandi Bahauddin</Eyebrow>
            <h1 className="mt-4 text-4xl font-bold leading-[1.1] tracking-tight text-gray-900 sm:text-5xl lg:text-[56px]">
              Aluminium & glass work, <span className="text-brand-500">made to your size.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-gray-600">
              Sliding windows, doors, shop fronts, partitions and glass cutting. Give us the width and height, and we give you an exact quotation, then cut, make and fit it.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/contact" className={buttonPrimary}>Get a free quotation <ArrowIcon /></Link>
              <a href={whatsappWith("Assalam o Alaikum, I would like a quotation.")} target="_blank" rel="noopener noreferrer" className={buttonWhatsApp}><WhatsAppIcon />WhatsApp</a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
              {HIGHLIGHTS.map((h) => (
                <li key={h} className="flex items-center gap-2 text-sm font-medium text-gray-700"><span className="text-brand-500"><CheckIcon size={16} /></span>{h}</li>
              ))}
            </ul>
          </div>
          <div className="relative">
            <div className="absolute inset-6 rounded-[40px] bg-brand-100/60 blur-2xl" />
            <HeroArt className="relative mx-auto w-full max-w-[560px]" />
          </div>
        </Container>
      </section>

      {/* Services */}
      <section className="py-16 sm:py-24">
        <Container>
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <SectionHeading eyebrow="What we do" title="Everything in glass and aluminium" text="From one window to a full building, we handle the measuring, making and fitting." />
            <Link href="/services" className={`${buttonLight} shrink-0`}>All services <ArrowIcon size={16} /></Link>
          </div>
          <div className="mt-12"><ServicesGrid /></div>
        </Container>
      </section>

      {/* How it works */}
      <section className="bg-brand-900 py-16 sm:py-24">
        <Container>
          <div className="max-w-2xl">
            <Eyebrow light>How it works</Eyebrow>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">From your sizes to a finished fitting</h2>
          </div>
          <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <li key={step.title} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500 text-sm font-bold text-white">{i + 1}</span>
                <h3 className="mt-5 text-lg font-semibold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-brand-200">{step.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Why us */}
      <section className="py-16 sm:py-24">
        <Container className="grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:items-center">
          <SectionHeading eyebrow="Why Madina" title="Clear prices and neat work" text="We work out every quotation from your real sizes, so the price you agree is the price you pay." />
          <div className="grid gap-5 sm:grid-cols-2">
            {REASONS.map((r) => (
              <div key={r.title} className="rounded-2xl border border-gray-200 bg-white p-6">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-500"><CheckIcon /></span>
                <h3 className="mt-4 font-semibold text-gray-900">{r.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">{r.text}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Location */}
      <section className="bg-gray-50 py-16 sm:py-24">
        <Container className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionHeading eyebrow="Visit our shop" title="Find us in Mandi Bahauddin" />
            <ul className="mt-8 space-y-4">
              <li className="flex gap-3 text-gray-700"><span className="mt-0.5 text-brand-500"><PinIcon /></span>{COMPANY.address}</li>
              <li><a href={PHONE_LINK} className="flex gap-3 font-semibold text-gray-900 hover:text-brand-600"><span className="text-brand-500"><PhoneIcon /></span>{COMPANY.phone}</a></li>
            </ul>
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(MAP_QUERY)}`} target="_blank" rel="noopener noreferrer" className={`${buttonLight} mt-8`}>Open in Google Maps <ArrowIcon size={16} /></a>
          </div>
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-theme-sm">
            <iframe title="Shop location map" src={`https://www.google.com/maps?q=${encodeURIComponent(MAP_QUERY)}&output=embed`} className="h-[340px] w-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        </Container>
      </section>

      <QuoteBand />
    </div>
  );
}
