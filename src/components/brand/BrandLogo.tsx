/* eslint-disable @next/next/no-img-element */
import React from "react";

/** Shop details printed on every quotation and invoice. Change them here only. */
export const COMPANY = {
  name: "Madina",
  fullName: "Madina Glass & Chawla Aluminium",
  subtitle: "Glass & Chawla Aluminium",
  tagline: "All work related to glass and aluminium is done satisfactorily.",
  phone: "0324-0744007",
  address: "Phalia Road, Near Total Petrol Pump, Mandi Bahauddin",
};

// Logo colours, taken from the Madina logo.
export const BRAND_RED = "#b50b0e";
export const BRAND_BLUE = "#064274";

/**
 * The Madina logo: the building mark as an image, with the name as real text
 * so it stays sharp at any size. A plain <img> (not next/image) so PDF export
 * and printing pick it up without a loader.
 */
export default function BrandLogo({ variant = "full", size = 40, className = "" }: {
  variant?: "full" | "mark";
  /** Height of the mark in pixels. */
  size?: number;
  className?: string;
}) {
  const mark = <img src="/images/logo/madina-mark.png" alt={variant === "mark" ? COMPANY.fullName : ""} style={{ height: size, width: "auto" }} draggable={false} className="shrink-0 select-none" />;
  if (variant === "mark") return <span className={`inline-flex ${className}`}>{mark}</span>;
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`} aria-label={COMPANY.fullName}>
      {mark}
      <span className="flex flex-col leading-none">
        {/* Logo red and blue; lighter shades in dark mode so they stay readable. */}
        <span className="font-black tracking-tight text-[#b50b0e] dark:text-[#f05252]" style={{ fontSize: size * 0.62 }}>{COMPANY.name}</span>
        <span className="mt-1 whitespace-nowrap font-semibold text-[#064274] dark:text-[#93c5fd]" style={{ fontSize: Math.max(9, size * 0.26) }}>{COMPANY.subtitle}</span>
      </span>
    </span>
  );
}
