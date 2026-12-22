"use client";

import React, { forwardRef } from "react";
import { DocSectionTitle, DocumentHeader, DocumentSheet, docNum, docTable, docTd, docTh } from "@/components/documents/DocumentKit";
import { downloadSheetPdf } from "@/components/documents/documentExport";
import { useRoznamchaBook } from "./BookContext";

export type Cell = string | number | null | undefined;
export interface ExportTable {
  title: string;
  note?: string;
  columns: { label: string; numeric?: boolean; nowrap?: boolean }[];
  rows: Cell[][];
  /** Shown in bold under the rows. */
  footer?: Cell[];
}

/** Saves tables as an Excel workbook, one sheet per table. */
export async function downloadExcel(filename: string, tables: ExportTable[]) {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  const used = new Set<string>();
  for (const table of tables) {
    const data = [table.columns.map((c) => c.label), ...table.rows.map((r) => r.map((v) => (v === null || v === undefined ? "" : v)))];
    if (table.footer) data.push(table.footer.map((v) => (v === null || v === undefined ? "" : v)));
    const sheet = XLSX.utils.aoa_to_sheet(data);
    sheet["!cols"] = table.columns.map((c, i) => ({ wch: Math.min(48, Math.max(c.label.length + 2, ...data.map((row) => String(row[i] ?? "").length + 1))) }));
    // Sheet names: max 31 characters, unique, no special characters.
    let name = table.title.replace(/[\\/?*[\]:]/g, " ").slice(0, 31).trim() || "Sheet";
    for (let n = 2; used.has(name); n += 1) name = `${name.slice(0, 28)} ${n}`;
    used.add(name);
    XLSX.utils.book_append_sheet(book, sheet, name);
  }
  XLSX.writeFile(book, filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`);
}

export async function downloadPdf(sheet: HTMLElement | null, filename: string) {
  if (!sheet) return;
  await downloadSheetPdf(sheet, filename);
}

const fmt = (v: Cell, numeric?: boolean) => {
  if (v === null || v === undefined || v === "") return "";
  if (numeric && typeof v === "number") return `${v < 0 ? "−" : ""}Rs. ${Math.abs(v).toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;
  return String(v);
};

/**
 * The printable A4 version of a register or report, on the shop letterhead.
 * Rendered off-screen and captured for the PDF.
 */
export const PrintableReport = forwardRef<HTMLDivElement, { id: string; title: string; number: string; subtitle?: string; summary?: [string, string][]; tables: ExportTable[] }>(
  function PrintableReport({ id, title, number, subtitle, summary, tables }, ref) {
    // Every printed report says which Roznamcha it is from.
    const state = useRoznamchaBook();
    const book = state?.book;
    const books = state?.books || [];
    const line = [books.length > 1 && book ? `Roznamcha: ${book.name}` : null, subtitle].filter(Boolean).join(" · ");
    return (
      <div ref={ref} aria-hidden style={{ position: "fixed", left: -10000, top: 0, width: 794 }}>
        <DocumentSheet id={id}>
          <DocumentHeader title={title} number={number} date={new Date()} />
          {line && <p data-pdf-block className="mt-3 text-[12.5px] font-semibold text-gray-800">{line}</p>}
          {summary && summary.length > 0 && (
            <div data-pdf-block className="mt-3 grid grid-cols-3 gap-2">
              {summary.map(([label, value]) => (
                <div key={label} className="rounded-md border border-gray-200 px-3 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gray-600">{label}</p>
                  <p className="text-[14px] font-bold text-gray-900">{value}</p>
                </div>
              ))}
            </div>
          )}
          {tables.map((table) => (
            <div key={table.title}>
              <DocSectionTitle note={table.note}>{table.title}</DocSectionTitle>
              <table className={docTable}>
                <thead>
                  <tr>{table.columns.map((c) => <th key={c.label} className={`${docTh} ${c.numeric ? "text-right" : ""}`}>{c.label}</th>)}</tr>
                </thead>
                <tbody>
                  {table.rows.length === 0 && (
                    <tr><td className={docTd} colSpan={table.columns.length}>Nothing in this period.</td></tr>
                  )}
                  {table.rows.map((row, i) => (
                    <tr key={i}>{row.map((v, j) => <td key={j} className={`${docTd} ${table.columns[j]?.numeric ? docNum : ""} ${table.columns[j]?.nowrap ? "whitespace-nowrap" : ""}`}>{fmt(v, table.columns[j]?.numeric)}</td>)}</tr>
                  ))}
                  {table.footer && (
                    <tr>{table.footer.map((v, j) => <td key={j} className={`${docTd} font-bold ${table.columns[j]?.numeric ? docNum : ""}`}>{fmt(v, table.columns[j]?.numeric)}</td>)}</tr>
                  )}
                </tbody>
              </table>
            </div>
          ))}
        </DocumentSheet>
      </div>
    );
  },
);
