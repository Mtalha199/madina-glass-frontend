"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Button from "@/components/ui/button/Button";
import Pagination from "@/components/tables/Pagination";
import { usePagination } from "@/hooks/usePagination";
import { AluminiumInvoice, AluminiumWindowType } from "@/lib/api/aluminium";
import { FileIcon, PlusIcon } from "@/icons";
import type { AluminiumQuotation } from "./QuotationForm";
import { ALUMINIUM_COPIES, type AluminiumCopy } from "./AluminiumDocument";

type InvoiceMode = AluminiumCopy;
type StatusFilter = "ALL" | "DRAFT" | "CONFIRMED";
type RowStatus = "DRAFT" | "CONFIRMED" | "STOCK_PENDING";

/** One line in the list: a saved draft, or a confirmed quotation with its bill. */
type Row = {
  key: string;
  number: string;
  customerName: string;
  customerPhone: string;
  windowSummary: string;
  date?: string;
  total: number;
  balance: number | null;
  paymentStatus?: string;
  status: RowStatus;
  quotation?: AluminiumQuotation;
  invoiceId?: number | null;
};

const money = (value: number) => `Rs. ${Math.round(Number(value || 0)).toLocaleString()}`;
const formatDate = (value?: string) => value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
const isThisMonth = (value?: string) => {
  if (!value) return false;
  const date = new Date(value), now = new Date();
  return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
};
// Quotation numbers carry a long unique id; show a short, readable form.
const shortNumber = (value: string) => {
  const match = /^([A-Z]+)-([0-9a-f]{8})-[0-9a-f-]+$/i.exec(value);
  return match ? `${match[1]}-${match[2].toUpperCase()}` : value;
};

const STATUS: Record<RowStatus, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300" },
  CONFIRMED: { label: "Confirmed", className: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400" },
  STOCK_PENDING: { label: "Confirmed · stock pending", className: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400" },
};
const PAYMENT: Record<string, string> = { PAID: "Paid", PARTIAL: "Partly paid", PENDING: "Unpaid", CANCELLED: "Cancelled" };

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
    <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
    <p className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">{value}</p>
    {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
  </div>;
}

// Small inline icons: crisp at 16px and aligned with the button text.
const glyph = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
const DownloadGlyph = () => <svg {...glyph}><path d="M12 4v11" /><path d="m7 10 5 5 5-5" /><path d="M5 20h14" /></svg>;
const PencilGlyph = () => <svg {...glyph}><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></svg>;
const ChevronGlyph = () => <svg {...glyph} width={14} height={14} className="text-gray-400"><path d="m6 9 6 6 6-6" /></svg>;

const TrashGlyph = () => <svg {...glyph} width={18} height={18}><path d="M4 7h16" /><path d="M10 11v6M14 11v6" /><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" /><path d="M9 7V4h6v3" /></svg>;

const MENU_WIDTH = 280;
const MENU_HEIGHT = 320;

/**
 * PDF choices for a confirmed quotation. The menu is drawn in a portal with
 * fixed position, so the table's scroll area cannot cut it off; it opens
 * upwards when there is no room below.
 */
function DownloadMenu({ onDownload }: { onDownload: (mode: InvoiceMode) => void }) {
  const [position, setPosition] = useState<{ top?: number; bottom?: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const toggle = () => {
    if (position) { setPosition(null); return; }
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const below = window.innerHeight - rect.bottom;
    const left = Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8));
    // Not enough room below: anchor the menu's bottom just above the button.
    setPosition(below < MENU_HEIGHT + 12 ? { bottom: window.innerHeight - rect.top + 6, left } : { top: rect.bottom + 6, left });
  };

  useEffect(() => {
    if (!position) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) setPosition(null);
    };
    const close = () => setPosition(null);
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [position]);

  return <>
    <button ref={buttonRef} type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={Boolean(position)} title="Download PDF"
      className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition dark:text-gray-300 dark:hover:bg-white/5 ${position ? "border-brand-300 bg-brand-25 text-brand-600 dark:border-brand-500/40" : "border-gray-200 text-gray-700 hover:bg-gray-50 dark:border-gray-700"}`}>
      <DownloadGlyph />PDF<ChevronGlyph />
    </button>
    {position && createPortal(
      <div ref={menuRef} role="menu" style={{ top: position.top, bottom: position.bottom, left: position.left, width: MENU_WIDTH }}
        className="fixed z-[100000] overflow-hidden rounded-xl border border-gray-200 bg-white p-1.5 text-left shadow-theme-lg dark:border-gray-800 dark:bg-gray-900">
                {[...new Set(ALUMINIUM_COPIES.map((c) => c.group))].map((group) => <div key={group} className="border-t border-gray-100 pt-1 first:border-0 first:pt-0 dark:border-gray-800">
          <p className="px-3 pb-0.5 pt-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-gray-400">{group}</p>
          {ALUMINIUM_COPIES.filter((c) => c.group === group).map((c) =>
            <button key={c.id} type="button" role="menuitem" onClick={() => { setPosition(null); onDownload(c.id); }}
              className="block w-full rounded-lg px-3 py-1.5 text-left transition hover:bg-gray-50 focus:bg-gray-50 focus:outline-none dark:hover:bg-white/5 dark:focus:bg-white/5">
              <span className="block text-sm font-medium text-gray-800 dark:text-gray-200">{c.label}</span>
            </button>)}
        </div>)}
      </div>,
      document.body,
    )}
  </>;
}

/** "Length sale · D-26, D-29 · 3 pcs · 32 ft" for a quotation that sells profiles by length. */
function lengthSummary(lines: Array<{ profileName: string; quantity: number; feet: number }>) {
  const names = [...new Set(lines.map((line) => line.profileName))];
  const pieces = lines.reduce((sum, line) => sum + Number(line.quantity || 0), 0);
  const feet = Math.round(lines.reduce((sum, line) => sum + Number(line.feet || 0), 0) * 100) / 100;
  return ["Length sale", names.length > 3 ? `${names.slice(0, 3).join(", ")} +${names.length - 3}` : names.join(", "), `${pieces} pc${pieces === 1 ? "" : "s"}`, `${feet} ft`].filter(Boolean).join(" · ");
}

export default function AluminiumQuotationsView({ quotations, invoices, windowTypes, deletingId, onCreate, onEdit, onDelete, onView, onViewQuotation, onDownload }: {
  quotations: AluminiumQuotation[];
  invoices: AluminiumInvoice[];
  windowTypes: AluminiumWindowType[];
  deletingId: number | null;
  onCreate: () => void;
  onEdit: (quotation: AluminiumQuotation) => void;
  onDelete: (quotation: AluminiumQuotation) => void;
  onView: (invoiceId: number) => void;
  onViewQuotation: (quotation: AluminiumQuotation) => void;
  onDownload: (invoiceId: number | null, copy: InvoiceMode, quotation?: AluminiumQuotation) => void;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");

  const rows = useMemo<Row[]>(() => {
    const invoiceById = new Map(invoices.map((invoice) => [invoice.id, invoice]));
    const typeName = (id?: number) => windowTypes.find((type) => type.id === id)?.name;
    const fromQuotes: Row[] = quotations.map((quote) => {
      const p = quote.payload;
      const invoice = quote.convertedInvoiceId ? invoiceById.get(quote.convertedInvoiceId) : undefined;
      const sizes = p.design?.drawings?.filter((d) => d.width > 0 && d.height > 0) || [];
      const pieces = sizes.reduce((sum, d) => sum + Number(d.quantity || 0), 0);
      const sizeText = sizes.length > 1
        ? `${sizes.length} sizes · ${pieces} windows`
        : sizes.length === 1 ? `${sizes[0].width} × ${sizes[0].height} in · ${sizes[0].quantity} pc${sizes[0].quantity === 1 ? "" : "s"}`
        : p.width && p.height ? `${p.width} × ${p.height} ${p.dimensionUnit || "in"}` : "";
      return {
        key: `q-${quote.id}`,
        number: quote.quotationNumber,
        customerName: p.customerName,
        customerPhone: p.customerPhone,
        windowSummary: p.saleType === "LENGTHS" ? lengthSummary(p.lengths || []) : [typeName(p.windowTypeId ?? undefined), sizeText].filter(Boolean).join(" · "),
        date: quote.updatedAt || quote.createdAt || invoice?.createdAt,
        total: Number(invoice?.billValue ?? p.billValue ?? 0),
        balance: quote.convertedInvoiceId ? Number(invoice?.balance ?? p.balance ?? 0) : null,
        paymentStatus: invoice?.status,
        status: !quote.convertedInvoiceId ? "DRAFT" : p.fulfillment?.confirmedWithShortage ? "STOCK_PENDING" : "CONFIRMED",
        quotation: quote,
        invoiceId: quote.convertedInvoiceId,
      };
    });
    // Older confirmed bills made before quotations were saved still belong here.
    const linked = new Set(quotations.map((quote) => quote.convertedInvoiceId).filter(Boolean));
    const legacy: Row[] = invoices.filter((invoice) => !linked.has(invoice.id)).map((invoice) => ({
      key: `i-${invoice.id}`,
      number: invoice.invoiceNumber,
      customerName: invoice.customerName,
      customerPhone: invoice.customerPhone,
      windowSummary: `${invoice.items?.length || 0} item${invoice.items?.length === 1 ? "" : "s"}`,
      date: invoice.createdAt,
      total: Number(invoice.billValue || 0),
      balance: Number(invoice.balance || 0),
      paymentStatus: invoice.status,
      status: "CONFIRMED",
      invoiceId: invoice.id,
    }));
    return [...fromQuotes, ...legacy].sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
  }, [quotations, invoices, windowTypes]);

  const totals = useMemo(() => {
    const drafts = rows.filter((row) => row.status === "DRAFT");
    const confirmed = rows.filter((row) => row.status !== "DRAFT");
    return {
      drafts: drafts.length,
      draftValue: drafts.reduce((sum, row) => sum + row.total, 0),
      confirmed: confirmed.length,
      monthValue: confirmed.filter((row) => isThisMonth(row.date)).reduce((sum, row) => sum + row.total, 0),
      monthCount: confirmed.filter((row) => isThisMonth(row.date)).length,
      balance: confirmed.reduce((sum, row) => sum + Math.max(0, row.balance || 0), 0),
      unpaid: confirmed.filter((row) => (row.balance || 0) > 0.5).length,
      stockPending: confirmed.filter((row) => row.status === "STOCK_PENDING").length,
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (status === "DRAFT" && row.status !== "DRAFT") return false;
      if (status === "CONFIRMED" && row.status === "DRAFT") return false;
      if (!query) return true;
      return [row.number, shortNumber(row.number), row.customerName, row.customerPhone, row.windowSummary].some((field) => String(field || "").toLowerCase().includes(query));
    });
  }, [rows, search, status]);

  const { currentPage, totalPages, paginatedItems, goToPage, totalItems } = usePagination(filtered, { itemsPerPage: 12 });
  useEffect(() => { goToPage(1); }, [search, status]); // eslint-disable-line react-hooks/exhaustive-deps

  const tabs: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: "ALL", label: "All", count: rows.length },
    { key: "DRAFT", label: "Saved drafts", count: totals.drafts },
    { key: "CONFIRMED", label: "Confirmed", count: totals.confirmed },
  ];

  return <div className="space-y-6">
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi label="Saved drafts" value={totals.drafts.toLocaleString()} hint={`Worth ${money(totals.draftValue)} · waiting for the customer`} />
      <Kpi label="Confirmed this month" value={money(totals.monthValue)} hint={`${totals.monthCount} quotation${totals.monthCount === 1 ? "" : "s"} this month`} />
      <Kpi label="Balance to collect" value={money(totals.balance)} hint={`${totals.unpaid} confirmed quotation${totals.unpaid === 1 ? "" : "s"} not fully paid`} />
      <Kpi label="Waiting for stock" value={totals.stockPending.toLocaleString()} hint="Confirmed while some profiles were short" />
    </div>

    <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex flex-col gap-4 border-b border-gray-100 p-5 dark:border-gray-800 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex w-fit rounded-lg bg-gray-100 p-1 dark:bg-gray-900" role="tablist" aria-label="Quotation status">
          {tabs.map((tab) => <button key={tab.key} type="button" role="tab" aria-selected={status === tab.key} onClick={() => setStatus(tab.key)}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition ${status === tab.key ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-500 hover:text-gray-700 dark:text-gray-400"}`}>
            {tab.label}
            <span className={`rounded-full px-1.5 text-xs ${status === tab.key ? "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400" : "bg-gray-200/70 text-gray-500 dark:bg-white/10"}`}>{tab.count}</span>
          </button>)}
        </div>
        <div className="relative sm:w-80">
          <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search number, customer or phone…" aria-label="Search quotations"
            className="h-11 w-full rounded-lg border border-gray-300 bg-transparent pl-10 pr-4 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90" />
        </div>
      </div>

      {filtered.length === 0 ? <div className="flex flex-col items-center px-6 py-16 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/15"><FileIcon className="h-7 w-7" /></span>
        <h3 className="mt-4 text-base font-semibold text-gray-900 dark:text-white">{rows.length ? "No quotations match" : "No quotations yet"}</h3>
        <p className="mt-1 max-w-sm text-sm text-gray-500">{rows.length ? "Try another search or status." : "Enter the window width and height, and the materials and total are calculated for you."}</p>
        {!rows.length && <Button className="mt-5" onClick={onCreate}><PlusIcon className="h-4 w-4" />New Quotation</Button>}
      </div> : <>
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead><tr className="border-b border-gray-100 bg-gray-50/60 text-xs font-medium uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:bg-white/[0.02]">
              <th className="px-5 py-3">Quotation</th>
              <th className="px-5 py-3">Customer</th>
              <th className="px-5 py-3">Window</th>
              <th className="px-5 py-3 text-right">Total</th>
              <th className="px-5 py-3 text-right">Balance</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right"><span className="sr-only">Actions</span></th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {paginatedItems.map((row) => {
                const quote = row.quotation;
                const open = () => { if (quote) onViewQuotation(quote); else if (row.invoiceId) onView(row.invoiceId); };
                return <tr key={row.key} className="transition hover:bg-gray-50/60 dark:hover:bg-white/[0.02]">
                  <td className="px-5 py-4">
                    <button type="button" onClick={open} className="font-medium text-gray-900 hover:text-brand-500 dark:text-white" title={row.number}>{shortNumber(row.number)}</button>
                    <div className="text-xs text-gray-500">{formatDate(row.date)}</div>
                  </td>
                  <td className="px-5 py-4"><div className="max-w-[200px] truncate font-medium text-gray-800 dark:text-gray-200">{row.customerName || "—"}</div><div className="text-xs text-gray-500">{row.customerPhone || "—"}</div></td>
                  <td className="px-5 py-4 text-gray-600 dark:text-gray-400"><span className="block max-w-[240px] truncate" title={row.windowSummary}>{row.windowSummary || "—"}</span></td>
                  <td className="px-5 py-4 text-right font-semibold text-gray-900 dark:text-white">{money(row.total)}</td>
                  <td className="px-5 py-4 text-right">
                    {row.balance === null ? <span className="text-gray-400">—</span> : <>
                      <div className={row.balance > 0.5 ? "font-medium text-gray-900 dark:text-white" : "text-gray-500"}>{row.balance > 0.5 ? money(row.balance) : "Nil"}</div>
                      {row.paymentStatus && <div className="text-xs text-gray-500">{PAYMENT[row.paymentStatus] || row.paymentStatus}</div>}
                    </>}
                  </td>
                  <td className="px-5 py-4"><span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS[row.status].className}`}>{STATUS[row.status].label}</span></td>
                  <td className="px-5 py-4">
                    {/* Fixed slots so View lines up on every row: View | Edit or PDF | Delete. */}
                    <div className="ml-auto grid w-[220px] grid-cols-[72px_96px_36px] items-center gap-2">
                      {row.status === "DRAFT" && quote ? <>
                        <button type="button" onClick={() => onViewQuotation(quote)} className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5">View</button>
                        <button type="button" onClick={() => onEdit(quote)} className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-brand-500 px-3 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600">
                          <PencilGlyph />Edit
                        </button>
                        {/* Drafts only: a confirmed quotation has stock and ledger entries. */}
                        <button type="button" onClick={() => onDelete(quote)} disabled={deletingId === quote.id} aria-label={`Delete draft ${shortNumber(row.number)}`} title="Delete draft"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-gray-500 transition hover:border-error-200 hover:bg-error-50 hover:text-error-600 disabled:opacity-50 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-error-500/15">
                          {deletingId === quote.id ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-error-500" /> : <TrashGlyph />}
                        </button>
                      </> : row.invoiceId ? <>
                        <button type="button" onClick={() => quote ? onViewQuotation(quote) : onView(row.invoiceId!)} className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5">View</button>
                        <DownloadMenu onDownload={(mode) => onDownload(row.invoiceId!, mode, quote)} />
                        <span aria-hidden />
                      </> : null}
                    </div>
                  </td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-gray-100 px-5 py-4 text-sm text-gray-500 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
          <span>{totalItems.toLocaleString()} quotation{totalItems === 1 ? "" : "s"}</span>
          {totalPages > 1 && <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={goToPage} itemsPerPage={12} totalItems={totalItems} />}
        </div>
      </>}
    </div>
  </div>;
}
