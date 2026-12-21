import type { Metadata } from "next";
import { Suspense } from "react";
import AccountsPage from "@/components/roznamcha/AccountsPage";

export const metadata: Metadata = {
  title: "Cash & Bank | Madina Glass And Aluminium",
  description: "Roznamcha — daily cashbook",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AccountsPage />
    </Suspense>
  );
}
