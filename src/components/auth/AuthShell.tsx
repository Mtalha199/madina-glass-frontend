/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import React from "react";
import BrandLogo, { COMPANY } from "@/components/brand/BrandLogo";
import { ThemeProvider } from "@/context/ThemeContext";

const FEATURES = [
  { title: "Aluminium quotations", text: "Enter width and height; profiles, cuts and the total are worked out for you." },
  { title: "Glass invoices & estimates", text: "Square-foot pricing, customer and walk-in bills." },
  { title: "Customer ledgers", text: "Payments, dues and balances in one place." },
];

const Tick = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

/** Two-panel sign-in screen: form on the left, Madina brand panel on the right. */
export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <div className="flex min-h-screen w-full bg-white dark:bg-gray-900">
        {/* Form side */}
        <div className="flex min-h-screen w-full flex-col px-6 py-6 sm:px-10 lg:w-1/2 lg:px-16">
          <div className="flex items-center justify-between">
            <Link href="/" aria-label={`${COMPANY.fullName} website`}><BrandLogo size={44} /></Link>
            <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M11 18l-6-6 6-6" /></svg>
              Back to website
            </Link>
          </div>

          <div className="flex flex-1 items-center justify-center py-10">
            <div className="w-full max-w-[420px]">{children}</div>
          </div>

          <p className="text-center text-xs text-gray-400 lg:text-left">
            © {new Date().getFullYear()} {COMPANY.fullName} · {COMPANY.phone}
          </p>
        </div>

        {/* Brand side */}
        <div className="relative hidden w-1/2 overflow-hidden bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950 lg:flex">
          <div className="pointer-events-none absolute inset-0 opacity-[0.06]" style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "56px 56px" }} />
          <div className="pointer-events-none absolute -right-32 -top-32 h-[420px] w-[420px] rounded-full bg-brand-500 opacity-30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-40 -left-24 h-[380px] w-[380px] rounded-full bg-[#b50b0e] opacity-[0.12] blur-3xl" />

          <div className="relative flex w-full flex-col justify-between p-12 xl:p-16">
            <div className="flex flex-1 flex-col justify-center">
              <div className="flex h-32 w-44 items-center justify-center rounded-3xl bg-white px-5 py-4 shadow-theme-xl">
                <img src="/images/logo/madina-mark.svg" alt="" className="h-full w-auto" draggable={false} />
              </div>
              <h2 className="mt-8 text-5xl font-black tracking-tight text-white">{COMPANY.name}</h2>
              <p className="mt-2 text-xl font-semibold text-brand-200">{COMPANY.subtitle}</p>
              <p className="mt-4 max-w-md text-base leading-relaxed text-brand-100/80">{COMPANY.tagline}</p>

              <ul className="mt-10 max-w-md space-y-4">
                {FEATURES.map((f) => (
                  <li key={f.title} className="flex gap-3.5">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20"><Tick /></span>
                    <span>
                      <span className="block text-sm font-semibold text-white">{f.title}</span>
                      <span className="block text-sm text-brand-200">{f.text}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-10 flex items-center gap-2 border-t border-white/10 pt-6 text-sm text-brand-200">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></svg>
              {COMPANY.address}
            </div>
          </div>
        </div>
      </div>
    </ThemeProvider>
  );
}
