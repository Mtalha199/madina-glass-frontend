import type { Metadata } from "next";
import { Suspense } from "react";
import AddTransactionPage from "@/components/roznamcha/AddTransactionPage";

export const metadata: Metadata = {
  title: "Add Transaction | Madina Glass And Aluminium",
  description: "Roznamcha — daily cashbook",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AddTransactionPage />
    </Suspense>
  );
}
