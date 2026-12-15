"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { businessDashboardApi, type BusinessDashboard as Data, type BusinessSection } from "@/lib/api/business-dashboard";

const money = (value: number) => `Rs. ${Math.round(Number(value || 0)).toLocaleString()}`;
// Short form for axis ticks and tight spaces, in Pakistani units (lakh / crore).
const shortMoney = (value: number) => {
  const v = Math.abs(Number(value || 0));
  if (v >= 1e7) return `${(value / 1e7).toFixed(v >= 1e8 ? 0 : 1)} Cr`;
  if (v >= 1e5) return `${(value / 1e5).toFixed(v >= 1e6 ? 0 : 1)} Lac`;
  if (v >= 1e3) return `${Math.round(value / 1e3)}K`;
  return `${Math.round(value)}`;
};
const pieces = (value: number) => Number(Number(value || 0).toFixed(2)).toLocaleString();
const shortDate = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

type Business = "GLASS" | "ALUMINIUM";
type View = "overview" | "glass" | "aluminium";

// Chart series colours (validated for colour-blind separation, light and dark).
const SERIES: Record<Business, { label: string; swatch: string; key: "glass" | "aluminium" }> = {
  GLASS: { label: "Glass", swatch: "bg-[#00b894] dark:bg-[#00a888]", key: "glass" },
  ALUMINIUM: { label: "Aluminium", swatch: "bg-[#257de0] dark:bg-[#338ced]", key: "aluminium" },
};

function Card({ title, description, action, children, className = "" }: { title: string; description?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] sm:p-6 ${className}`}>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-brand-500">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function ViewAll({ href, label = "View all" }: { href: string; label?: string }) {
  return <Link href={href} className="text-sm font-medium text-gray-500 hover:text-brand-500 dark:text-gray-400">{label} →</Link>;
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">{children}</p>;
}

/** Change vs last month. Shown as text with an arrow, never colour alone. */
function Change({ current, previous }: { current: number; previous: number }) {
  if (!previous) return <span className="text-xs text-gray-400">Nothing last month to compare</span>;
  const pct = ((current - previous) / previous) * 100;
  const up = pct >= 0;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${up ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400" : "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400"}`}>
      {up ? "▲" : "▼"} {Math.abs(pct).toFixed(0)}% <span className="font-normal opacity-80">vs last month</span>
    </span>
  );
}

function Kpi({ label, value, footer, accent = false }: { label: string; value: string; footer: React.ReactNode; accent?: boolean }) {
  return (
    <div className={`rounded-2xl border p-5 ${accent ? "border-brand-200 bg-brand-50/60 dark:border-brand-500/30 dark:bg-brand-500/10" : "border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]"}`}>
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-[28px]">{value}</p>
      <div className="mt-3 text-xs text-gray-500 dark:text-gray-400">{footer}</div>
    </div>
  );
}

function Swatch({ business, size = "h-2.5 w-2.5" }: { business: Business; size?: string }) {
  return <span className={`${size} shrink-0 rounded-sm ${SERIES[business].swatch}`} />;
}

/**
 * Monthly sales bars. With no `only`, aluminium and glass are stacked;
 * with `only`, it shows that one business. Hover for details; Table for exact numbers.
 */
function SalesChart({ months, only }: { months: Data["salesByMonth"]; only?: Business }) {
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  // Bottom of the stack first.
  const series: Business[] = only ? [only] : ["ALUMINIUM", "GLASS"];
  const valueOf = (m: Data["salesByMonth"][number], b: Business) => m[SERIES[b].key];
  const totals = months.map((m) => series.reduce((sum, b) => sum + valueOf(m, b), 0));
  const rawMax = Math.max(...totals, 0);
  // Round the top of the scale to a clean step so grid lines read well.
  const step = rawMax > 0 ? Math.pow(10, Math.floor(Math.log10(rawMax))) / 2 : 1;
  const max = rawMax > 0 ? Math.ceil(rawMax / step) * step : 1;
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((f) => max * f);
  const yearTotal = totals.reduce((sum, v) => sum + v, 0);
  const yearReceived = months.reduce((sum, m) => sum + m.received, 0);

  return (
    <Card
      title={only ? `${SERIES[only].label} sales — last 12 months` : "Sales — last 12 months"}
      description={only ? `${money(yearTotal)} billed` : `${money(yearTotal)} billed · ${money(yearReceived)} received`}
      action={
        <div className="flex items-center gap-4">
          {!only && (
            <div className="flex items-center gap-4 text-xs text-gray-600 dark:text-gray-300">
              {series.map((b) => <span key={b} className="inline-flex items-center gap-1.5"><Swatch business={b} />{SERIES[b].label}</span>)}
            </div>
          )}
          <button type="button" onClick={() => setShowTable((v) => !v)} className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5">
            {showTable ? "Chart" : "Table"}
          </button>
        </div>
      }
    >
      {showTable ? (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white text-left text-xs uppercase tracking-wide text-gray-500 dark:bg-gray-900 dark:text-gray-400">
              <tr>
                <th className="py-2">Month</th>
                {series.map((b) => <th key={b} className="py-2 text-right">{SERIES[b].label}</th>)}
                {!only && <><th className="py-2 text-right">Total</th><th className="py-2 text-right">Received</th></>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {[...months].reverse().map((m, ri) => (
                <tr key={m.key} className="text-gray-700 dark:text-gray-300">
                  <td className="py-2">{m.label}</td>
                  {series.map((b) => <td key={b} className="py-2 text-right">{money(valueOf(m, b))}</td>)}
                  {!only && <><td className="py-2 text-right font-medium text-gray-900 dark:text-white">{money(totals[months.length - 1 - ri])}</td><td className="py-2 text-right">{money(m.received)}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex gap-3">
          <div className="flex h-64 flex-col justify-between pb-6 text-right text-[11px] text-gray-400">
            {ticks.map((t) => <span key={t} className="-translate-y-1/2 leading-none first:translate-y-0">{shortMoney(t)}</span>)}
          </div>
          <div className="relative flex-1">
            <div className="pointer-events-none absolute inset-x-0 top-0 flex h-58 flex-col justify-between">
              {ticks.map((t) => <div key={t} className="border-t border-dashed border-gray-100 dark:border-gray-800" />)}
            </div>
            <div className="relative flex h-64 items-end gap-1.5 sm:gap-3" onMouseLeave={() => setHover(null)}>
              {months.map((m, i) => {
                const present = series.filter((b) => valueOf(m, b) > 0);
                return (
                  <div key={m.key} className="relative flex h-full flex-1 flex-col items-center" onMouseEnter={() => setHover(i)}>
                    <div className={`flex h-58 w-full items-end justify-center rounded-md ${hover === i ? "bg-gray-50 dark:bg-white/5" : ""}`}>
                      <div className="flex h-full w-full max-w-9 flex-col-reverse justify-start gap-[2px]">
                        {present.map((b, si) => (
                          <div key={b} className={`w-full ${si === present.length - 1 ? "rounded-t-[4px]" : ""} ${SERIES[b].swatch}`} style={{ height: `${(valueOf(m, b) / max) * 100}%`, minHeight: 3 }} />
                        ))}
                      </div>
                    </div>
                    <span className={`mt-2 text-[11px] ${hover === i ? "font-medium text-gray-800 dark:text-white" : "text-gray-400"}`}>{m.label.split(" ")[0]}</span>
                    {hover === i && (
                      <div className={`absolute top-0 z-10 w-48 rounded-xl border border-gray-200 bg-white p-3 text-xs shadow-lg dark:border-gray-700 dark:bg-gray-900 ${i > 8 ? "right-0" : i < 3 ? "left-0" : "left-1/2 -translate-x-1/2"}`}>
                        <p className="mb-2 font-semibold text-gray-900 dark:text-white">{m.label}</p>
                        <div className="space-y-1 text-gray-600 dark:text-gray-300">
                          {series.map((b) => (
                            <p key={b} className="flex justify-between gap-2"><span className="inline-flex items-center gap-1.5"><Swatch business={b} size="h-2 w-2" />{SERIES[b].label}</span><span>{money(valueOf(m, b))}</span></p>
                          ))}
                          {!only && (
                            <>
                              <p className="flex justify-between gap-2 border-t border-gray-100 pt-1 font-medium text-gray-900 dark:border-gray-800 dark:text-white"><span>Total</span><span>{money(totals[i])}</span></p>
                              <p className="flex justify-between gap-2"><span>Received</span><span>{money(m.received)}</span></p>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

const STATUS_STYLES: Record<string, string> = {
  PAID: "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400",
  PARTIAL: "bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400",
  PENDING: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300",
  CANCELLED: "bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400",
};
const STATUS_LABELS: Record<string, string> = { PAID: "Paid", PARTIAL: "Partly paid", PENDING: "Unpaid", CANCELLED: "Cancelled" };

function InvoicesTable({ title, description, rows, showType, action }: { title: string; description: string; rows: Data["recentSales"]; showType: boolean; action?: React.ReactNode }) {
  return (
    <Card title={title} description={description} action={action}>
      {rows.length === 0 ? (
        <Empty>No invoices yet.</Empty>
      ) : (
        <div className="-mx-5 overflow-x-auto sm:-mx-6">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-y border-gray-100 bg-gray-50 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:border-gray-800 dark:bg-white/[0.02] dark:text-gray-400">
                <th className="px-5 py-3 sm:px-6">Invoice</th><th className="px-3 py-3">Customer</th>{showType && <th className="px-3 py-3">Type</th>}<th className="px-3 py-3">Date</th><th className="px-3 py-3 text-right">Bill</th><th className="px-3 py-3 text-right">Balance</th><th className="px-5 py-3 sm:px-6">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {rows.map((sale) => (
                <tr key={`${sale.source}-${sale.id}`} className="text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/[0.02]">
                  <td className="px-5 py-3 font-medium text-gray-900 dark:text-white sm:px-6"><span className="block max-w-[180px] truncate" title={sale.number}>{sale.number}</span></td>
                  <td className="px-3 py-3"><span className="block max-w-[200px] truncate">{sale.customer}</span></td>
                  {showType && <td className="px-3 py-3"><span className="inline-flex items-center gap-1.5"><Swatch business={sale.source} size="h-2 w-2" />{SERIES[sale.source].label}</span></td>}
                  <td className="px-3 py-3 text-gray-500 dark:text-gray-400">{shortDate(sale.date)}</td>
                  <td className="px-3 py-3 text-right font-medium text-gray-900 dark:text-white">{money(sale.billValue)}</td>
                  <td className="px-3 py-3 text-right">{sale.balance > 0 ? money(sale.balance) : "—"}</td>
                  <td className="px-5 py-3 sm:px-6"><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[sale.status] || STATUS_STYLES.PENDING}`}>{STATUS_LABELS[sale.status] || sale.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/** Ranked list with a proportional bar: customer dues or top buyers. */
function RankedList({ rows, empty }: { rows: { key: string | number; name: string; amount: number; note?: string }[]; empty: string }) {
  if (rows.length === 0) return <Empty>{empty}</Empty>;
  const max = Math.max(...rows.map((r) => r.amount), 1);
  return (
    <ul className="space-y-4">
      {rows.map((row) => (
        <li key={row.key}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium text-gray-800 dark:text-gray-200">{row.name}{row.note && <span className="ml-2 text-xs font-normal text-gray-400">{row.note}</span>}</span>
            <span className="shrink-0 font-semibold text-gray-900 dark:text-white">{money(row.amount)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-gray-100 dark:bg-white/10"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(row.amount / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

function TopCustomers({ section, business }: { section: BusinessSection; business: Business }) {
  return (
    <Card title={`Top ${SERIES[business].label.toLowerCase()} customers`} description="By billing in the last 12 months">
      <RankedList empty="No sales in the last 12 months." rows={section.topCustomers.map((c) => ({ key: c.name, name: c.name, amount: c.amount, note: plural(c.invoices, "bill") }))} />
    </Card>
  );
}

function StockCard({ stock }: { stock: Data["stock"] }) {
  return (
    <Card title="Aluminium stock" description="Profiles running lowest first" action={<ViewAll href="/admin/aluminium/stock" label="Stock" />}>
      <div className="mb-4 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-gray-50 p-3 dark:bg-white/5"><p className="text-lg font-bold text-gray-900 dark:text-white">{stock.profiles}</p><p className="text-xs text-gray-500 dark:text-gray-400">Profiles</p></div>
        <div className="rounded-xl bg-gray-50 p-3 dark:bg-white/5"><p className="text-lg font-bold text-gray-900 dark:text-white">{pieces(stock.pieces)}</p><p className="text-xs text-gray-500 dark:text-gray-400">Pieces</p></div>
        <div className="rounded-xl bg-gray-50 p-3 dark:bg-white/5"><p className="text-lg font-bold text-gray-900 dark:text-white">{pieces(stock.offcuts)}</p><p className="text-xs text-gray-500 dark:text-gray-400">Off-cuts</p></div>
      </div>
      {stock.lowStock.length === 0 ? (
        <Empty>No stock added yet.</Empty>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {stock.lowStock.map((item) => (
            <li key={`${item.company}-${item.name}-${item.detail}`} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-gray-800 dark:text-gray-200">{item.name}</p>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">{[item.company, item.detail].filter(Boolean).join(" · ")}</p>
              </div>
              {item.pieces <= 0 ? (
                <span className="shrink-0 rounded-full bg-error-50 px-2.5 py-0.5 text-xs font-medium text-error-700 dark:bg-error-500/15 dark:text-error-400">Out of stock</span>
              ) : (
                <span className="shrink-0 text-sm font-semibold text-gray-900 dark:text-white">{pieces(item.pieces)} <span className="font-normal text-gray-500">pcs</span></span>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function PipelineLink({ href, label, count, note }: { href: string; label: string; count: number; note: string }) {
  return (
    <Link href={href} className="block rounded-xl border border-gray-200 p-4 transition hover:border-brand-300 dark:border-gray-800 dark:hover:border-brand-500/40">
      <div className="flex items-center justify-between"><p className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</p><span className="text-lg font-bold text-gray-900 dark:text-white">{count}</span></div>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{note}</p>
    </Link>
  );
}

function MiniStat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl bg-gray-50 p-4 dark:bg-white/5">
      <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
      <p className="mt-1 text-lg font-bold text-gray-900 dark:text-white">{value}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400">{note}</p>
    </div>
  );
}

/** Sales-this-month card for one business or both. */
function SalesKpi({ label, current, previous, invoices }: { label: string; current: number; previous: number; invoices: number }) {
  return <Kpi accent label={label} value={money(current)} footer={<div className="flex flex-col gap-1.5"><Change current={current} previous={previous} /><span>{plural(invoices, "invoice")} this month</span></div>} />;
}

function OverviewView({ data }: { data: Data }) {
  const { kpis, quotations, estimates, stock } = data;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SalesKpi label="Sales this month" current={kpis.salesThisMonth} previous={kpis.salesLastMonth} invoices={kpis.invoicesThisMonth} />
        <Kpi label="Received this month" value={money(kpis.receivedThisMonth)} footer={<span>Last month: {money(kpis.receivedLastMonth)}</span>} />
        <Kpi label="Customer dues" value={money(kpis.outstanding)} footer={<span>{plural(kpis.customersOwing, "customer")} owe money · aluminium and glass together</span>} />
        <Kpi label="Aluminium stock value" value={money(stock.value)} footer={<span>{pieces(stock.pieces)} pieces · {stock.profiles} profiles</span>} />
      </div>

      {/* Glass vs aluminium side by side */}
      <div className="grid gap-4 md:grid-cols-2">
        {(["ALUMINIUM", "GLASS"] as Business[]).map((b) => {
          const s = b === "GLASS" ? data.glass : data.aluminium;
          return (
            <div key={b} className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
              <span className={`h-12 w-1.5 rounded-full ${SERIES[b].swatch}`} />
              <div className="grid flex-1 grid-cols-3 gap-3">
                <div><p className="text-xs text-gray-500 dark:text-gray-400">{SERIES[b].label} · this month</p><p className="mt-1 text-lg font-bold text-gray-900 dark:text-white">{shortMoney(s.salesThisMonth)}</p></div>
                <div><p className="text-xs text-gray-500 dark:text-gray-400">Last 12 months</p><p className="mt-1 text-lg font-bold text-gray-900 dark:text-white">{shortMoney(s.salesYear)}</p></div>
                <div><p className="text-xs text-gray-500 dark:text-gray-400">Bills · 12 months</p><p className="mt-1 text-lg font-bold text-gray-900 dark:text-white">{s.invoicesYear.toLocaleString()}</p></div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2"><SalesChart months={data.salesByMonth} /></div>
        <Card title="Work in hand" description="Quotations and estimates not yet billed">
          <div className="space-y-3">
            <PipelineLink href="/admin/aluminium/invoices" label="Saved aluminium quotations" count={quotations.draft} note={`Worth ${money(quotations.draftValue)} · waiting to be confirmed`} />
            <PipelineLink href="/admin/estimate" label="Open glass estimates" count={estimates.open} note={`Worth ${money(estimates.openValue)} · ${estimates.converted} already invoiced`} />
            <div className="grid grid-cols-2 gap-3">
              <MiniStat label="Confirmed quotations" value={String(quotations.confirmed)} note={shortMoney(quotations.confirmedValue)} />
              <MiniStat label="Customers" value={String(kpis.customers)} note="on record" />
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Highest customer dues" description="Balance still to collect, from the customer ledger" action={<ViewAll href="/admin/users/permanent" label="Customers" />}>
          <RankedList empty="No customer owes money." rows={data.topDues.map((d) => ({ key: d.customerId, name: d.name, amount: d.amount }))} />
        </Card>
        <StockCard stock={stock} />
      </div>

      <InvoicesTable title="Recent invoices" description="Latest aluminium and glass bills" rows={data.recentSales} showType />
    </>
  );
}

function GlassView({ data }: { data: Data }) {
  const g = data.glass;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SalesKpi label="Glass sales this month" current={g.salesThisMonth} previous={g.salesLastMonth} invoices={g.invoicesThisMonth} />
        <Kpi label="Glass sales · 12 months" value={money(g.salesYear)} footer={<span>{plural(g.invoicesYear, "bill")} · avg {money(g.invoicesYear ? g.salesYear / g.invoicesYear : 0)}</span>} />
        <Kpi label="Open estimates" value={String(data.estimates.open)} footer={<span>Worth {money(data.estimates.openValue)}</span>} />
        <Kpi label="Estimates invoiced" value={String(data.estimates.converted)} footer={<span>Converted to glass invoices</span>} />
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2"><SalesChart months={data.salesByMonth} only="GLASS" /></div>
        <TopCustomers section={g} business="GLASS" />
      </div>
      <InvoicesTable title="Recent glass invoices" description="Latest glass bills" rows={g.recent} showType={false} action={<ViewAll href="/admin/invoice" label="All invoices" />} />
    </>
  );
}

function AluminiumView({ data }: { data: Data }) {
  const a = data.aluminium;
  const { quotations, stock } = data;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SalesKpi label="Aluminium sales this month" current={a.salesThisMonth} previous={a.salesLastMonth} invoices={a.invoicesThisMonth} />
        <Kpi label="Saved quotations" value={String(quotations.draft)} footer={<span>Worth {money(quotations.draftValue)} · not yet confirmed</span>} />
        <Kpi label="Confirmed quotations" value={String(quotations.confirmed)} footer={<span>Worth {money(quotations.confirmedValue)}</span>} />
        <Kpi label="Stock value" value={money(stock.value)} footer={<span>{pieces(stock.pieces)} pieces · {pieces(stock.offcuts)} off-cuts</span>} />
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2"><SalesChart months={data.salesByMonth} only="ALUMINIUM" /></div>
        <Card title="Saved quotations" description="Waiting for the customer to confirm" action={<ViewAll href="/admin/aluminium/invoices" label="Quotations" />}>
          {quotations.recentDrafts.length === 0 ? <Empty>No saved quotations.</Empty> : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-800">
              {quotations.recentDrafts.map((q) => (
                <li key={q.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0"><p className="truncate text-sm font-medium text-gray-800 dark:text-gray-200">{q.customer}</p><p className="truncate text-xs text-gray-500 dark:text-gray-400">{shortDate(q.createdAt)}</p></div>
                  <span className="shrink-0 text-sm font-semibold text-gray-900 dark:text-white">{money(q.billValue)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <StockCard stock={stock} />
        <TopCustomers section={a} business="ALUMINIUM" />
      </div>
      <InvoicesTable title="Recent aluminium invoices" description="Bills from confirmed quotations" rows={a.recent} showType={false} />
    </>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-16 w-72 rounded-xl bg-gray-100 dark:bg-white/5" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-36 rounded-2xl bg-gray-100 dark:bg-white/5" />)}</div>
      <div className="grid gap-6 xl:grid-cols-3"><div className="h-80 rounded-2xl bg-gray-100 xl:col-span-2 dark:bg-white/5" /><div className="h-80 rounded-2xl bg-gray-100 dark:bg-white/5" /></div>
    </div>
  );
}

const VIEWS: { id: View; label: string; business?: Business }[] = [
  { id: "overview", label: "Overview" },
  { id: "aluminium", label: "Aluminium", business: "ALUMINIUM" },
  { id: "glass", label: "Glass", business: "GLASS" },
];

export default function BusinessDashboard() {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("overview");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setData(await businessDashboardApi.getSummary());
      setError(null);
    } catch (err) {
      console.error("Error loading dashboard:", err);
      setError("The dashboard could not be loaded. Check that the server is running, then try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  }, []);

  if (loading && !data) return <Skeleton />;
  if (error || !data) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center dark:border-gray-800 dark:bg-white/[0.03]">
        <h3 className="mb-2 text-lg font-semibold text-gray-800 dark:text-white/90">Dashboard unavailable</h3>
        <p className="mb-5 text-sm text-gray-500 dark:text-gray-400">{error}</p>
        <button type="button" onClick={load} className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600">Try again</button>
      </div>
    );
  }

  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400">{today}</p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900 dark:text-white sm:text-3xl">{greeting}</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Here is how Madina Aluminium &amp; Glass is doing.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/aluminium/invoices" className="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600">New Aluminium Quotation</Link>
          <Link href="/admin/invoice/customer" className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-white/5">New Glass Invoice</Link>
        </div>
      </div>

      <div role="tablist" aria-label="Dashboard view" className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-1 dark:border-gray-800 dark:bg-white/[0.03]">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={view === v.id}
            onClick={() => setView(v.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${view === v.id ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white"}`}
          >
            {v.business && <Swatch business={v.business} size="h-2 w-2" />}
            {v.label}
          </button>
        ))}
      </div>

      {view === "overview" && <OverviewView data={data} />}
      {view === "aluminium" && <AluminiumView data={data} />}
      {view === "glass" && <GlassView data={data} />}
    </div>
  );
}
