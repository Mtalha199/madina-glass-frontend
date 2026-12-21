import type { Metadata } from "next";
import { Suspense } from "react";
import CategoriesPage from "@/components/roznamcha/CategoriesPage";

export const metadata: Metadata = {
  title: "Expense Categories | Madina Glass And Aluminium",
  description: "Roznamcha — daily cashbook",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <CategoriesPage />
    </Suspense>
  );
}
