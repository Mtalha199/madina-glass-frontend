import Link from "next/link";
import { Metadata } from "next";
import { COMPANY, SERVICES, whatsappWith } from "@/components/site/content";
import { ArrowIcon, CheckIcon, Container, PageHero, QuoteBand, SERVICE_ART, WhatsAppIcon } from "@/components/site/ui";

export const metadata: Metadata = {
  title: `Services | ${COMPANY.fullName}`,
  description: "Aluminium sliding windows, doors, shop fronts, jali, glass partitions and glass cutting in Mandi Bahauddin.",
};

export default function ServicesPage() {
  return (
    <div className="w-full overflow-x-hidden bg-white">
      <PageHero
        eyebrow="Our services"
        title="Glass and aluminium work for homes, shops and offices"
        text="Everything is made to your size. Tell us what you need and we will give you an exact quotation before any work starts."
      />

      <section className="py-16 sm:py-24">
        <Container className="space-y-20 sm:space-y-28">
          {SERVICES.map((s, i) => {
            const Art = SERVICE_ART[s.key];
            const flip = i % 2 === 1;
            return (
              <article id={s.key} key={s.key} className="grid scroll-mt-32 items-center gap-10 lg:grid-cols-2 lg:gap-16">
                <div className={`flex items-center justify-center rounded-3xl bg-gradient-to-br from-brand-25 to-brand-50 p-10 ${flip ? "lg:order-2" : ""}`}>
                  <Art className="h-64 w-auto sm:h-72" />
                </div>
                <div>
                  <span className="text-sm font-bold text-brand-500">{String(i + 1).padStart(2, "0")}</span>
                  <h2 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">{s.title}</h2>
                  <p className="mt-4 text-lg leading-relaxed text-gray-600">{s.short}</p>
                  <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                    {s.points.map((p) => (
                      <li key={p} className="flex items-start gap-2.5 text-sm text-gray-700">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-500"><CheckIcon size={13} /></span>{p}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <Link href="/contact" className="inline-flex items-center gap-2 rounded-xl bg-brand-500 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-600">Ask for a quotation <ArrowIcon size={16} /></Link>
                    <a href={whatsappWith(`Assalam o Alaikum, I would like a quotation for ${s.title}.`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-800 hover:bg-gray-50"><span className="text-[#1FAF38]"><WhatsAppIcon size={18} /></span>WhatsApp</a>
                  </div>
                </div>
              </article>
            );
          })}
        </Container>
      </section>

      <QuoteBand />
    </div>
  );
}
