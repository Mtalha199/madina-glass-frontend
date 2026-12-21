import type { Metadata } from "next";
import { Suspense } from "react";
import RoznamchaDashboard from "@/components/roznamcha/RoznamchaDashboard";

export const metadata: Metadata = {
  title: "Roznamcha | Madina Glass And Aluminium",
  description: "Roznamcha — daily cashbook",
};

export default function Page() {
  return (
    <Suspense fallback={null}>
      <RoznamchaDashboard />
    </Suspense>
  );
}
