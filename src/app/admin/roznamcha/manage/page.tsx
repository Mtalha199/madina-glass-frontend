import type { Metadata } from "next";
import { Suspense } from "react";
import ManageBooksPage from "@/components/roznamcha/ManageBooksPage";

export const metadata: Metadata = {
  title: "Manage Roznamchas | Madina Glass And Aluminium",
  description: "Roznamcha — daily cashbooks and who can use them",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <ManageBooksPage />
    </Suspense>
  );
}
