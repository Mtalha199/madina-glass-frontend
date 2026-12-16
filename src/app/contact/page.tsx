import { Metadata } from "next";
import QuoteRequestForm from "@/components/site/QuoteRequestForm";
import { COMPANY, MAP_QUERY, PHONE_LINK, WHATSAPP_LINK } from "@/components/site/content";
import { Container, PageHero, PhoneIcon, PinIcon, WhatsAppIcon } from "@/components/site/ui";

export const metadata: Metadata = {
  title: `Contact | ${COMPANY.fullName}`,
  description: `Call, WhatsApp or visit ${COMPANY.fullName} on ${COMPANY.address}.`,
};

export default function ContactPage() {
  const cards = [
    { icon: <PhoneIcon />, title: "Call us", value: COMPANY.phone, href: PHONE_LINK },
    { icon: <WhatsAppIcon />, title: "WhatsApp", value: COMPANY.phone, href: WHATSAPP_LINK, external: true },
    { icon: <PinIcon />, title: "Visit the shop", value: COMPANY.address, href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(MAP_QUERY)}`, external: true },
  ];

  return (
    <div className="w-full overflow-x-hidden bg-gray-50">
      <PageHero eyebrow="Contact" title="Get your quotation" text="Send your sizes on WhatsApp, call us, or visit the shop. We will work out the exact price for you." />

      <Container className="grid gap-8 py-14 sm:py-20 lg:grid-cols-[1.15fr_1fr]">
        <QuoteRequestForm />

        <div className="space-y-4">
          {cards.map((c) => (
            <a
              key={c.title}
              href={c.href}
              {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="flex items-start gap-4 rounded-2xl border border-gray-200 bg-white p-5 transition hover:border-brand-200 hover:shadow-theme-sm"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500">{c.icon}</span>
              <span>
                <span className="block text-sm text-gray-500">{c.title}</span>
                <span className="mt-0.5 block font-semibold text-gray-900">{c.value}</span>
              </span>
            </a>
          ))}
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
            <iframe title="Shop location map" src={`https://www.google.com/maps?q=${encodeURIComponent(MAP_QUERY)}&output=embed`} className="h-[300px] w-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        </div>
      </Container>
    </div>
  );
}
