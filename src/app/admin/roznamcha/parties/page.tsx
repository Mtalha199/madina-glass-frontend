import type { Metadata } from "next";
import { Suspense } from "react";
import PartiesPage from "@/components/roznamcha/PartiesPage";

export const metadata: Metadata = {
  title: "Party Ledger | Madina Glass And Aluminium",
  description: "Roznamcha — daily cashbook",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PartiesPage />
    </Suspense>
  );
}
