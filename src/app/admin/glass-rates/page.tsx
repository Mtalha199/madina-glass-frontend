import type { Metadata } from "next";
import React from "react";
import GlassRatesContent from "@/components/glass/GlassRatesContent";

export const metadata: Metadata = {
  title: "Glass Rates | Madina Glass And Aluminium",
  description: "Rate and polish rate per sq ft for every glass",
};

export default function GlassRatesPage() {
  return <GlassRatesContent />;
}
