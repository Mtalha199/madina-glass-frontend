"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { roznamchaApi, errorText, type DaySummary, type EntryKind } from "@/lib/api/roznamcha";
import RegisterTable from "./RegisterTable";
import { EntryDetailModal, EntryModal } from "./EntryModals";
import {
  ACCOUNT_KIND_LABEL,
  Card,
  ErrorBox,
  Field,
  Kpi,
  Notice,
  PageTitle,
  RoznamchaGate,
  RoznamchaTabs,
  addDays,
  fmtDate,
  inputClass,
  inlineInputClass,
  linkButton,
  money,
  outlineButton,
  primaryButton,
  todayPk,
  useCan,
  useToast,
} from "./shared";

/** First run: the shop says how much cash is in hand today (and, optionally, in the bank). */
function SetupCard({ onDone }: { onDone: () => void }) {
  const [cash, setCash] = useState({ name: "Shop Cash", openingBalance: "", openingDate: todayPk() });
  const [bank, setBank] = useState({ name: "", openingBalance: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (cash.name.trim().length < 2) return setError("Enter a name for the cash account");
    if (cash.openingBalance === "" || Number.isNaN(Number(cash.openingBalance))) return setError("Enter the cash in hand (0 if none)");
    setSaving(true);
    setError("");
    try {
      await roznamchaApi.createAccount({ name: cash.name.trim(), kind: "CASH", openingBalance: Number(cash.openingBalance), openingDate: cash.openingDate, isDefault: true });
      if (bank.name.trim()) {
        await roznamchaApi.createAccount({ name: bank.name.trim(), kind: "BANK", openingBalance: Number(bank.openingBalance || 0), openingDate: cash.openingDate, isDefault: true });
      }
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Start your Roznamcha" description="Count the cash in the shop and enter it here. Everything from this date on will be added to it.">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Cash account name" required>
          <input className={inputClass} value={cash.name} onChange={(e) => setCash({ ...cash, name: e.target.value })} />
        </Field>
        <Field label="Cash in hand (Rs.)" required>
          <input type="number" inputMode="decimal" className={inputClass} value={cash.openingBalance} onChange={(e) => setCash({ ...cash, openingBalance: e.target.value })} placeholder="0" />
        </Field>
        <Field label="Starting date" required hint="Usually today">
          <input type="date" className={inputClass} max={todayPk()} value={cash.openingDate} onChange={(e) => setCash({ ...cash, openingDate: e.target.value })} />
        </Field>
        <Field label="Bank account name (optional)" hint="e.g. the bank's name. You can add more later.">
          <input className={inputClass} value={bank.name} onChange={(e) => setBank({ ...bank, name: e.target.value })} />
        </Field>
        <Field label="Bank balance (Rs.)">
          <input type="number" inputMode="decimal" className={inputClass} value={bank.openingBalance} disabled={!bank.name.trim()} onChange={(e) => setBank({ ...bank, openingBalance: e.target.value })} placeholder="0" />
        </Field>
      </div>
      <div className="mt-4 space-y-3">
        <ErrorBox>{error}</ErrorBox>
        <Notice>Customer payments and amounts paid on invoices from the starting date are counted automatically. Earlier ones stay in the customer ledgers but not in this cashbook.</Notice>
        <div className="flex justify-end">
          <button type="button" className={primaryButton} disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Start Roznamcha"}</button>
        </div>
      </div>
    </Card>
  );
}

const QUICK: { kind: EntryKind; label: string }[] = [
  { kind: "RECEIPT", label: "↓ Money Received" },
  { kind: "PAYMENT", label: "↑ Money Paid" },
  { kind: "EXPENSE", label: "↑ Expense" },
  { kind: "TRANSFER", label: "⇄ Cash / Bank" },
];

export default function RoznamchaDashboard() {
  const can = useCan();
  const toast = useToast();
  const [date, setDate] = useState(todayPk());
  const [data, setData] = useState<DaySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState<EntryKind | null>(null);
  const [openRef, setOpenRef] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await roznamchaApi.summary(date));
    } catch (e) {
      setError(errorText(e, "Could not load the Roznamcha"));
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void load();
  }, [load]);

  const today = data?.today || todayPk();
  const isToday = date === today;
  const c = data?.cash;
  const b = data?.bank;
  const hasBank = !!b && !!data?.accounts.some((a) => a.kind !== "CASH");
  const dayWord = isToday ? "Today's" : "Day's";

  return (
    <RoznamchaGate>
      <RoznamchaTabs />
      <PageTitle
        title="Roznamcha"
        subtitle={fmtDate(date, true)}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={outlineButton} onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">←</button>
            <input type="date" className={inlineInputClass} value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Day" />
            <button type="button" className={outlineButton} disabled={isToday} onClick={() => setDate(addDays(date, 1))} aria-label="Next day">→</button>
            {!isToday && <button type="button" className={outlineButton} onClick={() => setDate(today)}>Today</button>}
          </div>
        }
      />

      <ErrorBox>{error}</ErrorBox>
      {loading && !data && <div className="h-72 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />}

      {data?.setupNeeded && (can.update ? <SetupCard onDone={() => { toast.show("Roznamcha started"); void load(); }} /> : <Notice>The Roznamcha has not been set up yet. Ask the admin to add the cash account.</Notice>)}

      {data && !data.setupNeeded && c && (
        <div className={`space-y-6 ${loading ? "opacity-60" : ""}`}>
          {can.create && (
            <div className="flex flex-wrap gap-2">
              {QUICK.map((q) => (
                <button key={q.kind} type="button" className={q.kind === "RECEIPT" ? primaryButton : outlineButton} onClick={() => setAdding(q.kind)}>{q.label}</button>
              ))}
            </div>
          )}

          <section aria-label="Cash" className="space-y-2">
            {hasBank && <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Cash</h2>}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              <Kpi label={`${dayWord} opening cash`} value={money(c.opening)} footer="Cash in hand at the start of the day" />
              <Kpi label="Cash received" value={money(c.received)} footer={!hasBank && data.allAccounts.received > c.received ? `${money(data.allAccounts.received)} with bank` : "Into the shop cash"} />
              <Kpi label="Cash paid" value={money(c.paid)} footer="To companies, suppliers and others" />
              <Kpi label="Expenses" value={money(c.expenses)} footer={!hasBank && data.allAccounts.expenses > c.expenses ? `${money(data.allAccounts.expenses)} with bank` : "Paid from cash"} />
              <Kpi label={`${dayWord} closing cash`} value={money(c.closing)} tone={c.closing < 0 ? "danger" : "accent"} footer={c.closing < 0 ? "Below zero — check the entries or the opening cash" : "Should match the cash in the drawer"} />
            </div>
          </section>

          {hasBank && b && (
            <section aria-label="Bank" className="space-y-2">
              <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Bank &amp; other accounts</h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                <Kpi label={`${dayWord} opening bank`} value={money(b.opening)} footer="In the bank at the start of the day" />
                <Kpi label="Received in bank" value={money(b.received)} footer={b.transfersIn > 0 ? `+ ${money(b.transfersIn)} moved in from cash` : "Bank, cheque and online payments"} />
                <Kpi label="Paid from bank" value={money(b.paid)} footer={b.transfersOut > 0 ? `− ${money(b.transfersOut)} moved out to cash` : "To companies, suppliers and others"} />
                <Kpi label="Bank expenses" value={money(b.expenses)} footer="Paid from the bank" />
                <Kpi label={`${dayWord} closing bank`} value={money(b.closing)} tone={b.closing < 0 ? "danger" : "accent"} footer={b.closing < 0 ? "Below zero — check the entries or the opening balance" : "Should match the bank statement"} />
              </div>
            </section>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            {hasBank ? (
              <Kpi label={`Cash + bank ${isToday ? "now" : "at day end"}`} value={money(Math.round((c.closing + data.bankBalance) * 100) / 100)} footer={<Link href="/admin/roznamcha/accounts" className={linkButton}>See all accounts</Link>} />
            ) : (
              <Kpi label="Bank & other accounts" value={money(data.bankBalance)} footer={<Link href="/admin/roznamcha/accounts" className={linkButton}>See all accounts</Link>} />
            )}
            <Kpi label={`Transactions ${isToday ? "today" : "this day"}`} value={String(data.transactionCount)} footer={<Link href={`/admin/roznamcha/register?from=${date}&to=${date}`} className={linkButton}>Open in register</Link>} />
            <div className="rounded-2xl border border-gray-200 bg-white p-4 text-sm dark:border-gray-800 dark:bg-white/[0.03] sm:p-5">
              <p className="font-medium text-gray-600 dark:text-gray-400">How the closing cash is worked out</p>
              <p className="mt-2 leading-6 text-gray-800 dark:text-gray-200">
                {money(c.opening)} opening<br />
                + {money(c.received)} received − {money(c.paid)} paid − {money(c.expenses)} expenses
                {(c.transfersIn > 0 || c.transfersOut > 0) && <><br />{c.transfersIn > 0 ? `+ ${money(c.transfersIn)} from bank ` : ""}{c.transfersOut > 0 ? `− ${money(c.transfersOut)} to bank` : ""}</>}
                <br />= <b>{money(c.closing)}</b>
              </p>
            </div>
          </div>

          {data.unassignedCount > 0 && (
            <Notice tone="warning">
              {data.unassignedCount} payment{data.unassignedCount === 1 ? "" : "s"} by bank, cheque or online have no account to go into, so they are not in any balance.{" "}
              <Link href="/admin/roznamcha/accounts" className="font-medium underline">Add a bank account</Link>.
            </Notice>
          )}

          <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_320px]">
            <Card title={`${isToday ? "Today's" : "This day's"} transactions`} description="All accounts. Click a row to see details, edit or cancel." padded={false}>
              <RegisterTable rows={data.rows} accounts={data.accounts} showDate={false} onOpen={setOpenRef} emptyText={isToday ? "Nothing entered today yet." : "Nothing on this day."} />
            </Card>
            <div className="grid gap-6 md:grid-cols-2 2xl:grid-cols-1 2xl:content-start">
              <Card title="Account balances" description="At the end of the day">
                <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                  {data.accounts.map((a) => (
                    <li key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                      <span>
                        <span className="font-medium text-gray-800 dark:text-gray-200">{a.name}</span>
                        <span className="block text-xs text-gray-500">{ACCOUNT_KIND_LABEL[a.kind]}</span>
                      </span>
                      <span className={`font-semibold ${a.closing < 0 ? "text-error-700" : "text-gray-900 dark:text-white"}`}>{money(a.closing)}</span>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card title="Expenses by category">
                {data.expensesByCategory.length === 0 ? (
                  <p className="text-sm text-gray-500">No expenses on this day.</p>
                ) : (
                  <ul className="space-y-2">
                    {data.expensesByCategory.map((cat) => (
                      <li key={cat.name} className="flex justify-between text-sm">
                        <span className="text-gray-700 dark:text-gray-300">{cat.name} <span className="text-gray-400">×{cat.count}</span></span>
                        <span className="font-medium text-gray-900 dark:text-white">{money(cat.total)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}

      <EntryModal
        isOpen={adding !== null}
        initialKind={adding || undefined}
        onClose={() => setAdding(null)}
        onSaved={(saved) => {
          toast.show(`Saved ${saved.ref}`);
          if (saved.date !== date) setDate(saved.date);
          else void load();
        }}
      />
      <EntryDetailModal refId={openRef} onClose={() => setOpenRef(null)} onChanged={() => void load()} />
      {toast.node}
    </RoznamchaGate>
  );
}
