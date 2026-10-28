import type { Metadata } from "next";
import AluminiumPageContent from "@/components/aluminium/AluminiumPageContent";

export const metadata: Metadata = {
  title: "Aluminium Stock | Madina Glass And Aluminium",
  description: "Manage aluminium profiles and available stock",
};

export default function AluminiumStockPage() {
  return <AluminiumPageContent key="stock" view="stock" />;
}
