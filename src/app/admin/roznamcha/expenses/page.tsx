import type { Metadata } from "next";
import { Suspense } from "react";
import ExpensesPage from "@/components/roznamcha/ExpensesPage";

export const metadata: Metadata = {
  title: "Expenses | Madina Glass And Aluminium",
  description: "Roznamcha — daily cashbook",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ExpensesPage />
    </Suspense>
  );
}
