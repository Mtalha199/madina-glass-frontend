"use client";

import { useEffect, useMemo, useState } from "react";
import Button from "@/components/ui/button/Button";
import Pagination from "@/components/tables/Pagination";
import { usePagination } from "@/hooks/usePagination";
import { AluminiumCompany, AluminiumStockEntry } from "@/lib/api/aluminium";
import { BoxCubeIcon, PlusIcon, TrashBinIcon } from "@/icons";
import { selectClass } from "./WindowDesignFields";

type StatusFilter = "IN_STOCK" | "OFFCUTS" | "USED" | "ALL";
const money = (value: number) => `Rs. ${Math.round(Number(value || 0)).toLocaleString()}`;
const num = (value: unknown) => Number(value || 0);
// Off-cuts are leftovers returned to stock by a confirmed quotation.
const isOffcut = (entry: AluminiumStockEntry) => entry.source === "MANUAL_ADJUSTMENT";
const profileOf = (entry: AluminiumStockEntry) => entry.companyProfileName || entry.priceItem?.type || "—";
const pieceLength = (entry: AluminiumStockEntry) => num(entry.priceItem?.length);
// Value of what is left: pieces × piece length (ft) × company rate per ft.
const entryValue = (entry: AluminiumStockEntry) => num(entry.remainingQuantity) * pieceLength(entry) * num(entry.priceItem?.saleRate);
const formatLength = (entry: AluminiumStockEntry) => {
  const length = entry.priceItem?.length;
  if (!length) return "—";
  return Number.isFinite(Number(length)) ? `${Number(Number(length).toFixed(2))} ft` : length;
};

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
    <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
    <p className="mt-2 text-2xl font-semibold text-gray-900 dark:text-white">{value}</p>
    {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
  </div>;
}

export default function AluminiumStockView({ entries, companies, onAdd, onDelete }: {
  entries: AluminiumStockEntry[]; companies: AluminiumCompany[];
  onAdd: () => void; onDelete: (entry: AluminiumStockEntry) => void;
}) {
  const [search, setSearch] = useState("");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<StatusFilter>("IN_STOCK");

  const totals = useMemo(() => {
    const available = entries.filter((entry) => num(entry.remainingQuantity) > 0);
    return {
      profiles: new Set(available.map((entry) => `${entry.companyName}|${profileOf(entry)}|${entry.companyThickness}|${entry.companyFinish}`)).size,
      pieces: available.reduce((sum, entry) => sum + num(entry.remainingQuantity), 0),
      offcuts: available.filter(isOffcut).reduce((sum, entry) => sum + num(entry.remainingQuantity), 0),
      value: available.reduce((sum, entry) => sum + entryValue(entry), 0),
    };
  }, [entries]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return entries.filter((entry) => {
      const left = num(entry.remainingQuantity);
      if (status === "IN_STOCK" && left <= 0) return false;
      if (status === "OFFCUTS" && (!isOffcut(entry) || left <= 0)) return false;
      if (status === "USED" && left > 0) return false;
      if (company && entry.companyName !== company) return false;
      if (!query) return true;
      return [profileOf(entry), entry.companyName, entry.companyThickness, entry.companyFinish, entry.reference, entry.priceItem?.length]
        .some((field) => String(field || "").toLowerCase().includes(query));
    });
  }, [entries, search, company, status]);

  const { currentPage, totalPages, paginatedItems, goToPage, totalItems } = usePagination(filtered, { itemsPerPage: 15 });
  // Back to page 1 whenever the filters change the list.
  useEffect(() => { goToPage(1); }, [search, company, status]); // eslint-disable-line react-hooks/exhaustive-deps

  const companyNames = [...new Set([...companies.map((row) => row.name), ...entries.map((entry) => entry.companyName).filter(Boolean) as string[]])];
  const tabs: Array<{ key: StatusFilter; label: string }> = [
    { key: "IN_STOCK", label: "In stock" }, { key: "OFFCUTS", label: "Off-cuts" }, { key: "USED", label: "Used up" }, { key: "ALL", label: "All" },
  ];

  return <div className="space-y-6">
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi label="Profiles in stock" value={totals.profiles.toLocaleString()} hint="Distinct profile, gauge and colour" />
      <Kpi label="Pieces available" value={Number(totals.pieces.toFixed(2)).toLocaleString()} hint="Full bars and off-cuts" />
      <Kpi label="Off-cut pieces" value={Number(totals.offcuts.toFixed(2)).toLocaleString()} hint="Leftovers from confirmed quotations" />
      <Kpi label="Estimated stock value" value={money(totals.value)} hint="Pieces × length (ft) × rate per ft" />
    </div>

    <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex flex-col gap-4 border-b border-gray-100 p-5 dark:border-gray-800 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex w-fit rounded-lg bg-gray-100 p-1 dark:bg-gray-900" role="tablist" aria-label="Stock status">
          {tabs.map((tab) => <button key={tab.key} type="button" role="tab" aria-selected={status === tab.key} onClick={() => setStatus(tab.key)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${status === tab.key ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-500 hover:text-gray-700 dark:text-gray-400"}`}>{tab.label}</button>)}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative sm:w-72">
            <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search profile, colour, reference…" aria-label="Search stock"
              className="h-11 w-full rounded-lg border border-gray-300 bg-transparent pl-10 pr-4 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90" />
          </div>
          <select aria-label="Filter by company" className={`${selectClass} sm:w-52`} value={company} onChange={(event) => setCompany(event.target.value)}>
            <option value="">All companies</option>{companyNames.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? <div className="flex flex-col items-center px-6 py-16 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-500 dark:bg-brand-500/15"><BoxCubeIcon className="h-7 w-7" /></span>
        <h3 className="mt-4 text-base font-semibold text-gray-900 dark:text-white">{entries.length ? "No stock matches these filters" : "No aluminium stock yet"}</h3>
        <p className="mt-1 max-w-sm text-sm text-gray-500">{entries.length ? "Try another search, company or status." : "Add your first purchase so quotations can use shop stock and show what to buy."}</p>
        {!entries.length && <Button className="mt-5" onClick={onAdd}><PlusIcon className="h-4 w-4" />Add Stock</Button>}
      </div> : <>
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead><tr className="border-b border-gray-100 bg-gray-50/60 text-xs font-medium uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:bg-white/[0.02]">
              <th className="px-5 py-3">Profile</th>
              <th className="px-5 py-3">Gauge · Colour</th>
              <th className="px-5 py-3 text-right">Piece length</th>
              <th className="px-5 py-3">Pieces left</th>
              <th className="px-5 py-3 text-right">Rate / ft</th>
              <th className="px-5 py-3 text-right">Value</th>
              <th className="px-5 py-3">Source</th>
              <th className="px-5 py-3"><span className="sr-only">Actions</span></th>
            </tr></thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {paginatedItems.map((entry) => {
                const total = num(entry.quantity);
                const left = num(entry.remainingQuantity);
                const percent = total > 0 ? Math.min(100, Math.max(0, (left / total) * 100)) : 0;
                return <tr key={entry.id} className="transition hover:bg-gray-50/60 dark:hover:bg-white/[0.02]">
                  <td className="px-5 py-4"><div className="font-medium text-gray-900 dark:text-white">{profileOf(entry)}</div><div className="text-xs text-gray-500">{entry.companyName || "—"}</div></td>
                  <td className="px-5 py-4 text-gray-700 dark:text-gray-300">{entry.companyThickness || "—"}<div className="text-xs text-gray-500">{entry.companyFinish || "—"}</div></td>
                  <td className="px-5 py-4 text-right text-gray-700 dark:text-gray-300">{formatLength(entry)}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-baseline gap-1"><span className={`font-semibold ${left > 0 ? "text-gray-900 dark:text-white" : "text-gray-400"}`}>{Number(left.toFixed(2))}</span><span className="text-xs text-gray-400">/ {Number(total.toFixed(2))}</span></div>
                    <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"><div className={`h-full rounded-full ${left <= 0 ? "bg-gray-300" : percent < 25 ? "bg-warning-500" : "bg-success-500"}`} style={{ width: `${percent}%` }} /></div>
                  </td>
                  <td className="px-5 py-4 text-right text-gray-700 dark:text-gray-300">{money(num(entry.priceItem?.saleRate))}</td>
                  <td className="px-5 py-4 text-right font-medium text-gray-900 dark:text-white">{money(entryValue(entry))}</td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${isOffcut(entry) ? "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400" : "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300"}`}>{isOffcut(entry) ? "Off-cut" : "Purchase"}</span>
                    <div className="mt-1 max-w-[180px] truncate text-xs text-gray-500" title={entry.reference || undefined}>{entry.reference || "—"} · {new Date(entry.createdAt).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" })}</div>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <button type="button" onClick={() => onDelete(entry)} aria-label={`Delete stock ${profileOf(entry)}`} title="Delete stock record"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-error-50 hover:text-error-600 dark:hover:bg-error-500/15"><TrashBinIcon className="h-4 w-4" /></button>
                  </td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-gray-100 px-5 py-4 text-sm text-gray-500 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
          <span>{totalItems.toLocaleString()} record{totalItems === 1 ? "" : "s"}</span>
          {totalPages > 1 && <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={goToPage} itemsPerPage={15} totalItems={totalItems} />}
        </div>
      </>}
    </div>
  </div>;
}
