"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { roznamchaApi, errorText, type Period, type Report } from "@/lib/api/roznamcha";
import { PrintableReport, downloadExcel, downloadPdf, type ExportTable } from "./exports";
import {
  Card,
  ErrorBox,
  Field,
  Kpi,
  METHOD_LABEL,
  PARTY_LABEL,
  PageTitle,
  RoznamchaGate,
  RoznamchaTabs,
  addDays,
  fmtDate,
  inputClass,
  money,
  outlineButton,
  selectClass,
  td,
  th,
  todayPk,
} from "./shared";

type Preset = "daily" | "weekly" | "monthly" | "year" | "custom";

function rangeFor(preset: Preset, today: string): { from: string; to: string; period: Period } {
  if (preset === "daily") return { from: today, to: today, period: "day" };
  if (preset === "weekly") {
    const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
    return { from: addDays(today, -weekday), to: today, period: "day" };
  }
  if (preset === "monthly") return { from: `${today.slice(0, 7)}-01`, to: today, period: "day" };
  if (preset === "year") return { from: `${today.slice(0, 4)}-01-01`, to: today, period: "month" };
  return { from: addDays(today, -29), to: today, period: "week" };
}

function Table({ table }: { table: ExportTable }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[480px]">
        <thead className="border-y border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-white/[0.02]">
          <tr>{table.columns.map((c) => <th key={c.label} className={`${th} ${c.numeric ? "text-right" : ""}`}>{c.label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {table.rows.length === 0 && <tr><td className={`${td} text-gray-500`} colSpan={table.columns.length}>Nothing in this period.</td></tr>}
          {table.rows.map((row, i) => (
            <tr key={i}>{row.map((v, j) => <td key={j} className={`${td} ${table.columns[j].numeric ? "text-right whitespace-nowrap" : ""}`}>{table.columns[j].numeric ? (v === null || v === undefined ? "" : money(Number(v))) : v}</td>)}</tr>
          ))}
          {table.footer && table.rows.length > 0 && (
            <tr className="bg-gray-50 font-semibold dark:bg-white/[0.02]">{table.footer.map((v, j) => <td key={j} className={`${td} ${table.columns[j].numeric ? "text-right whitespace-nowrap" : ""}`}>{table.columns[j].numeric && v !== "" && v !== null && v !== undefined ? money(Number(v)) : v}</td>)}</tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function ReportsPage() {
  const today = todayPk();
  const [preset, setPreset] = useState<Preset>("monthly");
  const [range, setRange] = useState(() => rangeFor("monthly", today));
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setReport(await roznamchaApi.report(range));
    } catch (e) {
      setError(errorText(e, "Could not load the report"));
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void load();
  }, [load]);

  const choose = (p: Preset) => {
    setPreset(p);
    if (p !== "custom") setRange(rangeFor(p, today));
  };

  const periodWord = range.period === "day" ? "Day" : range.period === "week" ? "Week" : "Month";
  const tables = useMemo<ExportTable[]>(() => {
    if (!report) return [];
    const t = report.totals;
    return [
      {
        title: `${periodWord} by ${periodWord.toLowerCase()}`,
        columns: [{ label: periodWord }, { label: "Received", numeric: true }, { label: "Paid", numeric: true }, { label: "Expenses", numeric: true }, { label: "Net", numeric: true }],
        rows: report.series.map((s) => [s.label, s.received, s.paid, s.expenses, s.received - s.paid - s.expenses]),
        footer: ["Total", t.received, t.paid, t.expenses, t.net],
      },
      {
        title: "Expenses by category",
        columns: [{ label: "Category" }, { label: "Entries" }, { label: "Total", numeric: true }],
        rows: report.byCategory.map((c) => [c.name, c.count, c.total]),
        footer: ["Total", report.byCategory.reduce((s, c) => s + c.count, 0), t.expenses],
      },
      {
        title: "Labour payments by person",
        columns: [{ label: "Person" }, { label: "Payments" }, { label: "Total", numeric: true }],
        rows: report.labourByPerson.map((p) => [p.name, p.count, p.total]),
        footer: ["Total", report.labourByPerson.reduce((s, p) => s + p.count, 0), report.labourByPerson.reduce((s, p) => s + p.total, 0)],
      },
      {
        title: "Party-wise",
        note: "Customers, aluminium companies, suppliers and others",
        columns: [{ label: "Name" }, { label: "Type" }, { label: "Received", numeric: true }, { label: "Paid", numeric: true }],
        rows: report.byParty.map((p) => [p.name, PARTY_LABEL[p.partyType as keyof typeof PARTY_LABEL] || p.partyType, p.received, p.paid]),
      },
      {
        title: "By payment method",
        columns: [{ label: "Method" }, { label: "Received", numeric: true }, { label: "Paid & spent", numeric: true }],
        rows: report.byMethod.map((m) => [METHOD_LABEL[m.method] || m.method, m.received, m.paid]),
      },
    ];
  }, [report, periodWord]);

  const label = range.from === range.to ? fmtDate(range.from, true) : `${fmtDate(range.from)} to ${fmtDate(range.to)}`;
  const fileName = `roznamcha-report-${range.from}-to-${range.to}`;

  return (
    <RoznamchaGate>
      <RoznamchaTabs />
      <PageTitle
        title="Financial Reports"
        subtitle={label}
        action={
          <div className="flex gap-2">
            <button type="button" className={outlineButton} disabled={!report || !!exporting} onClick={async () => { setExporting("xlsx"); try { await downloadExcel(fileName, tables); } finally { setExporting(""); } }}>{exporting === "xlsx" ? "Saving…" : "Excel"}</button>
            <button type="button" className={outlineButton} disabled={!report || !!exporting} onClick={async () => { setExporting("pdf"); try { await downloadPdf(document.getElementById("roznamcha-report-sheet"), fileName); } finally { setExporting(""); } }}>{exporting === "pdf" ? "Saving…" : "PDF"}</button>
          </div>
        }
      />

      <Card className="mb-6">
        <div className="mb-4 flex flex-wrap gap-2">
          {([["daily", "Daily (today)"], ["weekly", "This week"], ["monthly", "This month"], ["year", "This year"], ["custom", "Custom dates"]] as [Preset, string][]).map(([key, text]) => (
            <button key={key} type="button" onClick={() => choose(key)} className={`rounded-full px-3 py-1.5 text-sm font-medium ${preset === key ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300"}`}>{text}</button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="From"><input type="date" className={inputClass} value={range.from} max={range.to} onChange={(e) => { if (e.target.value) { setPreset("custom"); setRange({ ...range, from: e.target.value }); } }} /></Field>
          <Field label="To"><input type="date" className={inputClass} value={range.to} min={range.from} max={today} onChange={(e) => { if (e.target.value) { setPreset("custom"); setRange({ ...range, to: e.target.value }); } }} /></Field>
          <Field label="Group by">
            <select className={selectClass} value={range.period} onChange={(e) => setRange({ ...range, period: e.target.value as Period })}>
              <option value="day">Day</option>
              <option value="week">Week</option>
              <option value="month">Month</option>
            </select>
          </Field>
        </div>
      </Card>

      <ErrorBox>{error}</ErrorBox>

      {report && (
        <div className={`space-y-6 ${loading ? "opacity-60" : ""}`}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Total received" value={money(report.totals.received)} footer={`${report.totals.count} transactions`} />
            <Kpi label="Total paid" value={money(report.totals.paid)} footer="To companies, suppliers, others" />
            <Kpi label="Total expenses" value={money(report.totals.expenses)} />
            <Kpi label="Net (received − paid − expenses)" value={money(report.totals.net)} tone="accent" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Kpi label="Cash at the start" value={money(report.balances.cashOpening)} />
            <Kpi label="Cash at the end" value={money(report.balances.cashClosing)} tone={report.balances.cashClosing < 0 ? "danger" : "plain"} />
            <Kpi label="Moved between accounts" value={money(report.totals.transfers)} footer="Transfers: not income or expense" />
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            {tables.map((table) => (
              <Card key={table.title} title={table.title} description={table.note} padded={false}>
                <Table table={table} />
              </Card>
            ))}
          </div>
          <PrintableReport
            id="roznamcha-report-sheet"
            title="Report"
            number={range.from === range.to ? range.from : `${range.from} – ${range.to}`}
            subtitle={label}
            summary={[
              ["Received", money(report.totals.received)],
              ["Paid", money(report.totals.paid)],
              ["Expenses", money(report.totals.expenses)],
              ["Net", money(report.totals.net)],
              ["Cash at start", money(report.balances.cashOpening)],
              ["Cash at end", money(report.balances.cashClosing)],
            ]}
            tables={tables}
          />
        </div>
      )}
    </RoznamchaGate>
  );
}
