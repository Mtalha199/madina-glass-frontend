import { COMPANY, PHONE_LINK } from "./content";
import { Container, PageHero } from "./ui";

export type LegalSection = { title: string; body: string[] };

/** Plain text page used by Privacy Policy and Terms & Conditions. */
export default function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: LegalSection[] }) {
  return (
    <div className="w-full overflow-x-hidden bg-white">
      <PageHero eyebrow={COMPANY.fullName} title={title} text={intro} />
      <Container className="py-14 sm:py-20">
        <div className="mx-auto max-w-3xl space-y-10">
          {sections.map((s, i) => (
            <section key={s.title}>
              <h2 className="text-xl font-semibold text-gray-900">{i + 1}. {s.title}</h2>
              <div className="mt-3 space-y-3 text-base leading-relaxed text-gray-600">
                {s.body.map((p) => <p key={p}>{p}</p>)}
              </div>
            </section>
          ))}
          <section className="rounded-2xl border border-gray-200 bg-gray-50 p-6">
            <h2 className="font-semibold text-gray-900">Questions?</h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              Call or WhatsApp us on <a href={PHONE_LINK} className="font-semibold text-brand-600 hover:underline">{COMPANY.phone}</a>, or visit the shop at {COMPANY.address}.
            </p>
          </section>
        </div>
      </Container>
    </div>
  );
}
