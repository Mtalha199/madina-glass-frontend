"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import BrandLogo from "@/components/brand/BrandLogo";
import { COMPANY, NAV_LINKS, PHONE_LINK } from "@/components/site/content";
import { PhoneIcon } from "@/components/site/ui";

const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

export default function PublicNavbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the mobile menu on navigation.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-200/80 bg-white/95 backdrop-blur">
      {/* Top strip with phone and address */}
      <div className="hidden bg-brand-900 text-xs text-brand-100 sm:block">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <span className="truncate">{COMPANY.address}</span>
          <a href={PHONE_LINK} className="flex shrink-0 items-center gap-1.5 font-semibold text-white hover:text-brand-100">
            <PhoneIcon size={14} /> {COMPANY.phone}
          </a>
        </div>
      </div>

      <nav className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label={`${COMPANY.fullName} home`} className="shrink-0">
          <BrandLogo size={46} />
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => {
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${active ? "bg-brand-50 text-brand-600" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"}`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <Link href="/admin/auth/signin" className="text-sm font-medium text-gray-500 hover:text-gray-800">Staff login</Link>
          <Link href="/contact" className="rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white shadow-theme-xs transition hover:bg-brand-600">Get a quote</Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </nav>

      {open && (
        <div className="border-t border-gray-200 bg-white md:hidden">
          <ul className="space-y-1 px-4 py-4">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={`block rounded-lg px-4 py-3 text-base font-medium ${isActive(pathname, link.href) ? "bg-brand-50 text-brand-600" : "text-gray-700 hover:bg-gray-50"}`}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="grid gap-2 border-t border-gray-100 px-4 py-4">
            <Link href="/contact" className="rounded-xl bg-brand-500 px-5 py-3 text-center text-sm font-semibold text-white">Get a quote</Link>
            <a href={PHONE_LINK} className="flex items-center justify-center gap-2 rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-800"><PhoneIcon size={16} />{COMPANY.phone}</a>
            <Link href="/admin/auth/signin" className="py-2 text-center text-sm text-gray-500">Staff login</Link>
          </div>
        </div>
      )}
    </header>
  );
}
