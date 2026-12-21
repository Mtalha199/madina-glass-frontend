"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { roznamchaApi, errorText, type RegisterResult, type Report } from "@/lib/api/roznamcha";
import RegisterTable from "./RegisterTable";
import { EntryDetailModal, EntryModal } from "./EntryModals";
import {
  Card,
  ErrorBox,
  Field,
  PageTitle,
  RoznamchaGate,
  RoznamchaTabs,
  fmtDate,
  inputClass,
  linkButton,
  money,
  primaryButton,
  selectClass,
  todayPk,
  useCan,
  useToast,
} from "./shared";

/** Expense management: what was spent, on what, and to whom. */
export default function ExpensesPage() {
  const can = useCan();
  const toast = useToast();
  const today = todayPk();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [category, setCategory] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [register, setRegister] = useState<RegisterResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [openRef, setOpenRef] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [r, reg] = await Promise.all([
        roznamchaApi.report({ from, to, period: "day" }),
        roznamchaApi.register({ from, to, kind: "EXPENSE" }),
      ]);
      setReport(r);
      setRegister(reg);
    } catch (e) {
      setError(errorText(e, "Could not load expenses"));
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = (register?.rows || []).filter((r) => !category || String(r.categoryId) === category);
  const max = Math.max(1, ...(report?.byCategory || []).map((c) => c.total));

  return (
    <RoznamchaGate>
      <RoznamchaTabs />
      <PageTitle
        title="Expenses"
        subtitle="Food and tea, labour, transport, bills, rent and other shop spending."
        action={can.create && <button type="button" className={primaryButton} onClick={() => setAdding(true)}>+ Add expense</button>}
      />

      <Card className="mb-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="From"><input type="date" className={inputClass} value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></Field>
          <Field label="To"><input type="date" className={inputClass} value={to} min={from} max={today} onChange={(e) => e.target.value && setTo(e.target.value)} /></Field>
          <Field label="Category">
            <select className={selectClass} value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {(report?.byCategory || []).map((c) => <option key={c.name} value={c.categoryId ?? ""}>{c.name}</option>)}
            </select>
          </Field>
        </div>
      </Card>

      <ErrorBox>{error}</ErrorBox>

      <div className={`grid gap-6 2xl:grid-cols-[minmax(0,1fr)_340px] ${loading ? "opacity-60" : ""}`}>
        <Card title={`Expenses · ${fmtDate(from)} to ${fmtDate(to)}`} description={`${rows.length} expenses · ${money(rows.filter((r) => r.status === "ACTIVE").reduce((s, r) => s + r.amount, 0))}`} padded={false}>
          <RegisterTable rows={rows} accounts={register?.accounts || []} onOpen={setOpenRef} emptyText="No expenses in this period." expensesOnly />
        </Card>

        <div className="grid gap-6 md:grid-cols-2 2xl:grid-cols-1 2xl:content-start">
          <Card title="By category" description={report ? `Total ${money(report.totals.expenses)}` : undefined}>
            {!report?.byCategory.length ? (
              <p className="text-sm text-gray-500">No expenses yet.</p>
            ) : (
              <ul className="space-y-3">
                {report.byCategory.map((c) => (
                  <li key={c.name}>
                    <button type="button" className="w-full text-left" onClick={() => setCategory(category === String(c.categoryId) ? "" : String(c.categoryId ?? ""))}>
                      <span className="flex justify-between text-sm">
                        <span className={`text-gray-700 dark:text-gray-300 ${category === String(c.categoryId) ? "font-semibold" : ""}`}>{c.name}</span>
                        <span className="font-medium text-gray-900 dark:text-white">{money(c.total)}</span>
                      </span>
                      <span className="mt-1 block h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-white/5">
                        <span className="block h-full rounded-full bg-brand-500" style={{ width: `${(c.total / max) * 100}%` }} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Labour payments by person">
            {!report?.labourByPerson.length ? (
              <p className="text-sm text-gray-500">No labour payments in this period.</p>
            ) : (
              <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                {report.labourByPerson.map((p) => (
                  <li key={`${p.partyId}-${p.name}`} className="flex items-center justify-between py-2 text-sm">
                    <span>
                      {p.partyId ? <Link className={linkButton} href={`/admin/roznamcha/parties?type=LABOUR&id=${p.partyId}`}>{p.name}</Link> : p.name}
                      <span className="text-gray-400"> ×{p.count}</span>
                    </span>
                    <span className="font-medium text-gray-900 dark:text-white">{money(p.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <EntryModal isOpen={adding} initialKind="EXPENSE" lockKind onClose={() => setAdding(false)} onSaved={(saved) => { toast.show(`Saved ${saved.ref}`); void load(); }} />
      <EntryDetailModal refId={openRef} onClose={() => setOpenRef(null)} onChanged={() => void load()} />
      {toast.node}
    </RoznamchaGate>
  );
}
