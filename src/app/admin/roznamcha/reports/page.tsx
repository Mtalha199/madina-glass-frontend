import type { Metadata } from "next";
import { Suspense } from "react";
import ReportsPage from "@/components/roznamcha/ReportsPage";

export const metadata: Metadata = {
  title: "Financial Reports | Madina Glass And Aluminium",
  description: "Roznamcha — daily cashbook",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ReportsPage />
    </Suspense>
  );
}
