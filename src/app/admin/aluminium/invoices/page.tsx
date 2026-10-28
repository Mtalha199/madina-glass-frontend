import type { Metadata } from "next";
import AluminiumPageContent from "@/components/aluminium/AluminiumPageContent";

export const metadata: Metadata = {
  title: "Aluminium Quotations | Madina Glass And Aluminium",
  description: "Calculate aluminium materials and manage customer quotations",
};

export default function AluminiumInvoicesPage() {
  return <AluminiumPageContent key="invoices" view="invoices" />;
}
