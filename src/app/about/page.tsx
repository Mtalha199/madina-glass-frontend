import { Metadata } from "next";
import { HeroArt } from "@/components/site/illustrations";
import { COMPANY, REASONS, STEPS } from "@/components/site/content";
import { CheckIcon, Container, PageHero, QuoteBand, SectionHeading, ServicesGrid } from "@/components/site/ui";

export const metadata: Metadata = {
  title: `About | ${COMPANY.fullName}`,
  description: `${COMPANY.fullName}: glass cutting, aluminium windows, doors and shop fronts in Mandi Bahauddin.`,
};

export default function AboutPage() {
  return (
    <div className="w-full overflow-x-hidden bg-white">
      <PageHero eyebrow="About us" title={COMPANY.fullName} text={COMPANY.tagline} />

      <section className="py-16 sm:py-24">
        <Container className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Who we are" title="Your local glass and aluminium shop" />
            <div className="mt-6 space-y-4 text-base leading-relaxed text-gray-600">
              <p>
                {COMPANY.fullName} is on {COMPANY.address}. We cut and supply glass, and make and fit aluminium windows, doors, shop fronts, jali and partitions.
              </p>
              <p>
                Every job starts with your sizes. Our system works out each profile, each cut and each piece of glass from the width and height, so you get an exact quotation and a clear bill.
              </p>
            </div>
            <ul className="mt-8 space-y-3">
              {REASONS.map((r) => (
                <li key={r.title} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white"><CheckIcon size={14} /></span>
                  <span><span className="font-semibold text-gray-900">{r.title}.</span> <span className="text-gray-600">{r.text}</span></span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl bg-gradient-to-br from-brand-25 to-brand-50 p-6 sm:p-10">
            <HeroArt className="mx-auto w-full max-w-[520px]" />
          </div>
        </Container>
      </section>

      <section className="bg-gray-50 py-16 sm:py-24">
        <Container>
          <SectionHeading eyebrow="How we work" title="Four simple steps" center />
          <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <li key={step.title} className="rounded-2xl border border-gray-200 bg-white p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-sm font-bold text-brand-600">{i + 1}</span>
                <h3 className="mt-5 font-semibold text-gray-900">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">{step.text}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="py-16 sm:py-24">
        <Container>
          <SectionHeading eyebrow="What we make" title="Our services" />
          <div className="mt-12"><ServicesGrid /></div>
        </Container>
      </section>

      <QuoteBand />
    </div>
  );
}
