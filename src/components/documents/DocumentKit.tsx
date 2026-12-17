/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useRef, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { BRAND_BLUE, BRAND_RED, COMPANY } from "@/components/brand/BrandLogo";
import { downloadSheetPdf, printSheet } from "./documentExport";

// Building blocks for every printed quotation and invoice, so glass and
// aluminium documents look the same. Colours are plain hex (no opacity
// modifiers) so the PDF export renders them exactly.

export const docMoney = (value: number) => `Rs. ${Math.round(Number(value || 0)).toLocaleString("en-PK")}`;
export const docDate = (value?: string | Date) => value ? new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export const docTable = "w-full border-collapse text-left text-[12.5px]";
export const docTh = "border-b-2 border-gray-300 bg-gray-50 px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-wider text-gray-700";
export const docTd = "border-b border-gray-200 px-3 py-1.5 align-middle text-gray-900";
export const docNum = "text-right tabular-nums whitespace-nowrap";

/** The white A4 sheet everything sits on. */
export function DocumentSheet({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <div id={id} className="doc-sheet mx-auto w-full max-w-[794px] bg-white px-10 py-8 text-gray-900 shadow-theme-md ring-1 ring-gray-200" style={{ fontFamily: "inherit" }}>
      {children}
    </div>
  );
}

/** Letterhead: logo, shop details, and the document's title, number and date. */
export function DocumentHeader({ title, number, date, extra }: { title: string; number: string; date?: string | Date; extra?: React.ReactNode }) {
  return (
    <div data-pdf-block>
      <div className="flex items-start justify-between gap-6">
        <div className="flex items-center gap-4">
          <img src="/images/logo/madina-mark.png" alt="" style={{ height: 64, width: "auto" }} />
          <div>
            <p className="text-[30px] font-black leading-none tracking-tight" style={{ color: BRAND_RED }}>{COMPANY.name}</p>
            <p className="mt-1 text-[13px] font-bold" style={{ color: BRAND_BLUE }}>{COMPANY.subtitle}</p>
            <p className="mt-1.5 text-[11px] leading-snug text-gray-700">{COMPANY.address}<br />Phone: {COMPANY.phone}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[22px] font-black uppercase leading-none tracking-[0.12em]" style={{ color: BRAND_BLUE }}>{title}</p>
          <table className="ml-auto mt-3 text-[12px]">
            <tbody>
              <tr><td className="pr-3 text-gray-600">No.</td><td className="font-semibold text-gray-900">{number}</td></tr>
              <tr><td className="pr-3 text-gray-600">Date</td><td className="font-semibold text-gray-900">{docDate(date)}</td></tr>
              {extra}
            </tbody>
          </table>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-[3px]">
        <div style={{ height: 3, background: BRAND_RED }} />
        <div style={{ height: 1, background: BRAND_BLUE }} />
      </div>
    </div>
  );
}

/** Small labelled block, e.g. "Bill to". */
export function DocBlock({ label, children, align = "left" }: { label: string; children: React.ReactNode; align?: "left" | "right" }) {
  return (
    <div className={align === "right" ? "text-right" : ""}>
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-gray-600">{label}</p>
      <div className="mt-1 text-[12.5px] leading-relaxed text-gray-800">{children}</div>
    </div>
  );
}

export function DocSectionTitle({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div data-pdf-block className="mb-1.5 mt-5 flex items-baseline justify-between gap-3">
      <h3 className="text-[12px] font-bold uppercase tracking-[0.14em]" style={{ color: BRAND_BLUE }}>{children}</h3>
      {note && <span className="text-[11px] text-gray-600">{note}</span>}
    </div>
  );
}

/** Right-aligned totals. The last row with `strong` is the amount to pay. */
export function DocTotals({ rows }: { rows: Array<{ label: string; value: string; strong?: boolean; accent?: boolean }> }) {
  return (
    <div data-pdf-block className="ml-auto mt-4 w-full max-w-[300px] text-[12.5px]">
      {rows.map((row) => row.strong ? (
        <div key={row.label} className="mt-2 flex items-center justify-between rounded-md px-4 py-3 text-white" style={{ background: BRAND_BLUE }}>
          <span className="text-[12px] font-bold uppercase leading-none tracking-wider">{row.label}</span>
          <span className="text-[17px] font-black leading-none tabular-nums">{row.value}</span>
        </div>
      ) : (
        <div key={row.label} className="flex justify-between border-b border-gray-200 px-1 py-1">
          <span className="text-gray-700">{row.label}</span>
          <span className={`tabular-nums ${row.accent ? "font-bold" : "font-semibold text-gray-900"}`} style={row.accent ? { color: BRAND_RED } : undefined}>{row.value}</span>
        </div>
      ))}
    </div>
  );
}

/** Notes, signatures and the shop's line at the bottom of the sheet. */
export function DocumentFooter({ notes, signatures = ["Customer Signature", "For Madina Glass"] }: { notes?: React.ReactNode; signatures?: string[] }) {
  return (
    <div data-pdf-block className="mt-6">
      {notes && <div className="mb-5 rounded-md border border-gray-200 bg-gray-50 px-4 py-2.5 text-[11.5px] leading-relaxed text-gray-700">{notes}</div>}
      <div className="grid grid-cols-2 gap-16">
        {signatures.map((label) => (
          <div key={label} className="text-center">
            <div className="h-9 border-b border-gray-500" />
            <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-700">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 border-t border-gray-200 pt-2 text-center text-[10.5px] text-gray-600">
        {COMPANY.tagline} · {COMPANY.phone}
      </div>
    </div>
  );
}

/** One printable version of a document. `group` sorts many versions into labelled rows. */
export type DocCopy = { id: string; label: string; hint: string; group?: string };

/**
 * Modal with a toolbar (copy switch, Print, Download PDF) above the sheet.
 * `children(copyId)` renders the sheet for the selected copy; `sidePanel`
 * shows staff-only details (never printed).
 */
export function DocumentModal({ isOpen, onClose, title, subtitle, copies, copy, onCopyChange, fileName, sheetId, children, sidePanel, options }: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  copies: DocCopy[];
  copy: string;
  onCopyChange: (id: string) => void;
  fileName: (copyId: string) => string;
  sheetId: string;
  children: React.ReactNode;
  sidePanel?: React.ReactNode;
  /** Switches for the selected copy, e.g. "Show drawings". Not printed. */
  options?: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const sheet = () => sheetRef.current?.querySelector<HTMLElement>(`#${sheetId}`) || null;
  const download = async () => {
    const node = sheet();
    if (!node || busy) return;
    setBusy(true);
    try { await downloadSheetPdf(node, fileName(copy)); } finally { setBusy(false); }
  };
  const current = copies.find((c) => c.id === copy);

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="m-4 max-h-[95vh] max-w-[1000px] overflow-y-auto">
      <div className="sticky top-0 z-10 border-b border-gray-200 bg-white px-6 py-4 pr-20 dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-lg font-semibold text-gray-900 dark:text-white">{title}</h3>
            {subtitle && <p className="truncate text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => { const node = sheet(); if (node) printSheet(node); }} className="inline-flex h-10 items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 9V2h12v7" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M6 14h12v8H6z" /></svg>
              Print
            </button>
            <button type="button" onClick={() => void download()} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600 disabled:opacity-60">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></svg>
              {busy ? "Preparing PDF…" : "Download PDF"}
            </button>
          </div>
        </div>
        {copies.some((c) => c.group) ? (
          <div className="mt-4 space-y-2.5">
            {[...new Set(copies.map((c) => c.group || ""))].map((group) => (
              <div key={group} className="flex flex-wrap items-center gap-2">
                <span className="w-[76px] shrink-0 text-[11px] font-semibold uppercase tracking-wider text-gray-400">{group}</span>
                {copies.filter((c) => (c.group || "") === group).map((c) => (
                  <button key={c.id} type="button" aria-pressed={copy === c.id} onClick={() => onCopyChange(c.id)}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${copy === c.id ? "bg-brand-500 text-white shadow-theme-xs" : "bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-800 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700"}`}>
                    {c.label}
                  </button>
                ))}
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-2.5 dark:border-gray-800">
              {current && <span className="text-xs text-gray-500 dark:text-gray-400">{current.hint}</span>}
              {options}
            </div>
          </div>
        ) : copies.length > 1 && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div role="tablist" aria-label="Copy" className="inline-flex rounded-lg bg-gray-100 p-1 dark:bg-gray-800">
              {copies.map((c) => (
                <button key={c.id} type="button" role="tab" aria-selected={copy === c.id} onClick={() => onCopyChange(c.id)}
                  className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition ${copy === c.id ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-700 dark:text-white" : "text-gray-500 hover:text-gray-700 dark:text-gray-400"}`}>
                  {c.label}
                </button>
              ))}
            </div>
            {current && <span className="text-xs text-gray-500 dark:text-gray-400">{current.hint}</span>}
          </div>
        )}
      </div>
      {sidePanel && <div className="border-b border-gray-200 px-6 py-5 dark:border-gray-800">{sidePanel}</div>}
      <div ref={sheetRef} className="bg-gray-100 p-4 sm:p-8 dark:bg-gray-950">{children}</div>
    </Modal>
  );
}
