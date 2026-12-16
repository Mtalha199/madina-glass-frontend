import { Metadata } from "next";
import LegalPage from "@/components/site/LegalPage";
import { COMPANY } from "@/components/site/content";

export const metadata: Metadata = {
  title: `Privacy Policy | ${COMPANY.fullName}`,
  description: `How ${COMPANY.fullName} uses the details you share with us.`,
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="We only ask for the details we need to give you a quotation, do your work and keep your bill."
      sections={[
        {
          title: "What we collect",
          body: [
            "Your name, phone number and address, the sizes and type of work you ask about, and the quotations, invoices and payments for your work.",
          ],
        },
        {
          title: "How we use it",
          body: [
            "To prepare your quotation, make and fit your work, keep your bill and payment record, and contact you about your order.",
            "We do not sell your details or use them for anything else.",
          ],
        },
        {
          title: "WhatsApp and phone",
          body: [
            "When you send a request from this website, it opens in WhatsApp on your own phone. The message is sent by WhatsApp, not stored on this website.",
          ],
        },
        {
          title: "Who can see it",
          body: [
            "Only our own staff can see your records, through a login. Our fitting team gets the sizes they need for the work, without prices.",
          ],
        },
        {
          title: "Your choices",
          body: [
            "You can ask us at any time what details we hold about you, or ask us to correct them.",
          ],
        },
      ]}
    />
  );
}
