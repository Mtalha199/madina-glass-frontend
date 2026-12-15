import type { Metadata } from "next";
import QuotationSettingsPageContent from "@/components/aluminium/QuotationSettingsPageContent";

export const metadata: Metadata = {
  title: "Quotation Settings | Madina Glass And Aluminium",
  description: "Default materials and deductions for new aluminium quotations",
};

export default function QuotationSettingsPage() {
  return <QuotationSettingsPageContent />;
}
