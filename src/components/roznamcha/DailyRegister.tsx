"use client";

import { useSearchParams } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { roznamchaApi, errorText, type RegisterResult, type RegisterRow } from "@/lib/api/roznamcha";
import RegisterTable, { describe } from "./RegisterTable";
import { EntryDetailModal, EntryModal } from "./EntryModals";
import { PrintableReport, downloadExcel, downloadPdf, type ExportTable } from "./exports";
import {
  Card,
  ErrorBox,
  Field,
  KIND_LABEL,
  Kpi,
  METHOD_LABEL,
  PageTitle,
  RoznamchaGate,
  RoznamchaTabs,
  addDays,
  fmtDate,
  inputClass,
  money,
  outlineButton,
  primaryButton,
  selectClass,
  todayPk,
  useCan,
  useToast,
} from "./shared";
import DayPicker from "./DayPicker";

const PRESETS = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
] as const;

function presetRange(key: (typeof PRESETS)[number]["key"]) {
  const today = todayPk();
  if (key === "yesterday") return { from: addDays(today, -1), to: addDays(today, -1) };
  if (key === "week") {
    const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
    return { from: addDays(today, -weekday), to: today };
  }
  if (key === "month") return { from: `${today.slice(0, 7)}-01`, to: today };
  return { from: today, to: today };
}

/** One line for the Excel/PDF register: "Kind: what happened — remarks". */
function exportDescription(r: RegisterRow, text: string) {
  const kind = KIND_LABEL[r.kind];
  const parts = [r.status === "CANCELLED" ? "[Cancelled] " : "", text.startsWith(kind) ? text : `${kind}: ${text}`];
  // Transfers between own accounts are neither received nor paid, so the amount goes in the text.
  if (r.internalTransfer) parts.push(` (${money(r.amount)}, not income or expense)`);
  if (r.description) parts.push(` — ${r.description}`);
  return parts.join("");
}

export default function DailyRegister() {
  const params = useSearchParams();
  const can = useCan();
  const toast = useToast();
  const [filters, setFilters] = useState(() => ({
    from: params.get("from") || todayPk(),
    to: params.get("to") || params.get("from") || todayPk(),
    accountId: params.get("accountId") || "all",
    kind: params.get("kind") || "",
    method: "",
    q: params.get("q") || "",
    includeCancelled: false,
  }));
  const [search, setSearch] = useState(filters.q);
  const [data, setData] = useState<RegisterResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openRef, setOpenRef] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [exporting, setExporting] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await roznamchaApi.register(filters));
    } catch (e) {
      setError(errorText(e, "Could not load the register"));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void load();
  }, [load]);

  // Search as you type, a moment after typing stops.
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.q === search ? f : { ...f, q: search })), 350);
    return () => clearTimeout(t);
  }, [search]);

  const set = (patch: Partial<typeof filters>) => setFilters((f) => ({ ...f, ...patch }));
  const accounts = data?.accounts || [];
  const scopeName = filters.accountId === "all" ? "All accounts" : accounts.find((a) => String(a.id) === filters.accountId)?.name || "Account";
  const period = filters.from === filters.to ? fmtDate(filters.from, true) : `${fmtDate(filters.from)} to ${fmtDate(filters.to)}`;
  const filtered = !!(filters.kind || filters.method || filters.q);

  const exportTable = useMemo<ExportTable>(() => ({
    title: "Register",
    note: `${scopeName}${filtered ? " · filtered" : ""}`,
    columns: [{ label: "Date", nowrap: true }, { label: "ID", nowrap: true }, { label: "Description" }, { label: "Party / Person" }, { label: "Method" }, { label: "Received", numeric: true }, { label: "Paid", numeric: true }, { label: "Balance", numeric: true }],
    rows: [
      ["", "", "Opening balance", "", "", null, null, data?.openingBalance ?? 0],
      ...(data?.rows || []).map((r) => [
        fmtDate(r.date),
        r.ref,
        exportDescription(r, describe(r, accounts)),
        r.partyName || "",
        r.method ? METHOD_LABEL[r.method] || r.method : "",
        r.received || null,
        r.paid || null,
        r.balance,
      ]),
    ],
    footer: ["", "", "Closing balance", "", "", data?.totalReceived ?? 0, data?.totalPaid ?? 0, data?.closingBalance ?? 0],
  }), [data, accounts, scopeName, filtered]);

  const fileName = `roznamcha-${filters.from}${filters.to !== filters.from ? `-to-${filters.to}` : ""}`;

  return (
    <RoznamchaGate>
      <RoznamchaTabs />
      <PageTitle
        title="Daily Register"
        subtitle="Every transaction in time order, with the running balance."
        action={
          <div className="flex flex-wrap gap-2">
            <button type="button" className={outlineButton} disabled={!data || !!exporting} onClick={async () => { setExporting("xlsx"); try { await downloadExcel(fileName, [exportTable]); } finally { setExporting(""); } }}>
              {exporting === "xlsx" ? "Saving…" : "Excel"}
            </button>
            <button type="button" className={outlineButton} disabled={!data || !!exporting} onClick={async () => { setExporting("pdf"); try { await downloadPdf(document.getElementById("roznamcha-register-sheet"), fileName); } finally { setExporting(""); } }}>
              {exporting === "pdf" ? "Saving…" : "PDF"}
            </button>
            {can.create && <button type="button" className={primaryButton} onClick={() => setAdding(true)}>+ Add transaction</button>}
          </div>
        }
      />

      <Card className="mb-6">
        <div className="mb-4 flex flex-wrap gap-2">
          {PRESETS.map((p) => {
            const r = presetRange(p.key);
            // Light only the first matching preset (on a Monday "Today" and "This week" are the same range).
            const activeKey = PRESETS.find((q) => { const x = presetRange(q.key); return x.from === filters.from && x.to === filters.to; })?.key;
            const active = p.key === activeKey;
            return (
              <button key={p.key} type="button" onClick={() => set(r)} className={`rounded-full px-3 py-1.5 text-sm font-medium ${active ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300"}`}>
                {p.label}
              </button>
            );
          })}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <Field label="From"><DayPicker label="From" value={filters.from} max={filters.to} format="j M Y" className="w-full" onChange={(day) => set({ from: day })} /></Field>
          <Field label="To"><DayPicker label="To" value={filters.to} min={filters.from} max={todayPk()} format="j M Y" className="w-full" onChange={(day) => set({ to: day })} /></Field>
          <Field label="Account">
            <select className={selectClass} value={filters.accountId} onChange={(e) => set({ accountId: e.target.value })}>
              <option value="all">All accounts</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
          <Field label="Type">
            <select className={selectClass} value={filters.kind} onChange={(e) => set({ kind: e.target.value })}>
              <option value="">All types</option>
              <option value="RECEIPT">Received</option>
              <option value="PAYMENT">Paid</option>
              <option value="EXPENSE">Expense</option>
              <option value="TRANSFER">Transfer</option>
            </select>
          </Field>
          <Field label="Method">
            <select className={selectClass} value={filters.method} onChange={(e) => set({ method: e.target.value })}>
              <option value="">All methods</option>
              {Object.entries(METHOD_LABEL).filter(([k]) => k !== "OTHER").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Search" className="sm:col-span-2 lg:col-span-2">
            <input type="search" className={inputClass} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Customer, company, supplier, person, ID…" />
          </Field>
        </div>
        <label className="mt-3 inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
          <input type="checkbox" className="h-4 w-4 rounded border-gray-300" checked={filters.includeCancelled} onChange={(e) => set({ includeCancelled: e.target.checked })} />
          Show cancelled transactions
        </label>
      </Card>

      <ErrorBox>{error}</ErrorBox>

      {data && (() => {
        const sum = data.summary;
        const isToday = filters.from === filters.to && filters.to === todayPk();
        const word = isToday ? "Today's " : "";
        const cap = (text: string) => (isToday ? text : text.charAt(0).toUpperCase() + text.slice(1));
        return (
          <div className={`mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5 ${loading ? "opacity-60" : ""}`}>
            <Kpi label={`${word}${cap("total received")}`} value={money(sum?.received ?? data.totalReceived)} footer="Cash + bank" />
            <Kpi label={`${word}${cap("cash received")}`} value={money(sum?.cashReceived ?? 0)} footer="Into the shop cash" />
            <Kpi label={`${word}${cap("bank received")}`} value={money(sum?.bankReceived ?? 0)} footer="Bank, cheque and online" />
            <Kpi label={`${word}${cap("expenses")}`} value={money(sum?.expenses ?? 0)} footer={sum && sum.payments > 0 ? `Also ${money(sum.payments)} paid to companies & suppliers` : "Shop expenses"} />
            <Kpi label="Closing balance" value={money(data.closingBalance)} tone={data.closingBalance < 0 ? "danger" : "accent"} footer={`${scopeName} · opening ${money(data.openingBalance)}`} />
          </div>
        );
      })()}

      <Card
        title={`${scopeName} · ${period}`}
        description={filtered ? "Some rows are hidden by the filters. Each balance is still the real balance after that row." : `${data?.rows.length ?? 0} transactions`}
        padded={false}
        className={loading ? "opacity-60" : ""}
      >
        {data ? (
          <RegisterTable rows={data.rows} accounts={accounts} openingBalance={data.openingBalance} closingBalance={data.closingBalance} onOpen={setOpenRef} emptyText="No transactions match." />
        ) : (
          <div className="h-60 animate-pulse bg-gray-50 dark:bg-white/5" />
        )}
      </Card>

      {data && (
        <PrintableReport
          id="roznamcha-register-sheet"
          title="Roznamcha"
          number={filters.from === filters.to ? filters.from : `${filters.from} – ${filters.to}`}
          subtitle={`${scopeName} · ${period}`}
          summary={[["Opening", money(data.openingBalance)], ["Received", money(data.totalReceived)], ["Closing", money(data.closingBalance)]]}
          tables={[exportTable]}
        />
      )}

      <EntryModal isOpen={adding} onClose={() => setAdding(false)} onSaved={(saved) => { toast.show(`Saved ${saved.ref}`); void load(); }} />
      <EntryDetailModal refId={openRef} onClose={() => setOpenRef(null)} onChanged={() => void load()} />
      {toast.node}
    </RoznamchaGate>
  );
}
