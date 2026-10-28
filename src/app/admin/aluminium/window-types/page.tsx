import type { Metadata } from "next";
import WindowTypesPageContent from "@/components/aluminium/WindowTypesPageContent";

export const metadata: Metadata = {
  title: "Window Types | Madina Glass And Aluminium",
  description: "Manage aluminium window and door types",
};

export default function WindowTypesPage() {
  return <WindowTypesPageContent />;
}
