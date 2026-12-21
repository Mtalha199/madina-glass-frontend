import type { Metadata } from "next";
import { Suspense } from "react";
import DailyRegister from "@/components/roznamcha/DailyRegister";

export const metadata: Metadata = {
  title: "Daily Register | Madina Glass And Aluminium",
  description: "Roznamcha — daily cashbook",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <DailyRegister />
    </Suspense>
  );
}
