import { Metadata } from "next";
import LegalPage from "@/components/site/LegalPage";
import { COMPANY } from "@/components/site/content";

export const metadata: Metadata = {
  title: `Terms & Conditions | ${COMPANY.fullName}`,
  description: `Terms for quotations and work by ${COMPANY.fullName}.`,
};

// General terms only. The terms printed on each quotation (set by staff in
// the portal under Settings → Terms & Conditions) apply to that order.
export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & Conditions"
      intro="These general terms apply to quotations and work by our shop. The terms printed on your quotation apply to your order."
      sections={[
        {
          title: "Quotations",
          body: [
            "Every quotation is worked out from the sizes given. If the sizes change after measuring, the price changes with them.",
            "Rates for glass and aluminium can change with the market, so please confirm your quotation before work starts.",
          ],
        },
        {
          title: "Sizes",
          body: [
            "Where you give us the sizes yourself, please check them carefully. Work cut to the sizes you gave cannot be returned.",
          ],
        },
        {
          title: "Payment",
          body: [
            "Payment terms, including any advance, are written on your quotation. Your invoice shows the total, what you have paid and the balance.",
          ],
        },
        {
          title: "Fitting",
          body: [
            "Our team fits the work at your site on the agreed day. Please make sure the openings are ready and the site can be reached.",
          ],
        },
        {
          title: "Glass",
          body: [
            "Glass is fragile. Once it is fitted and checked with you, please take care with it.",
          ],
        },
      ]}
    />
  );
}
