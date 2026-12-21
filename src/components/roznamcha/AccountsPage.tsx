"use client";

import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { roznamchaApi, errorText, type AccountKind, type CashAccount } from "@/lib/api/roznamcha";
import { EntryModal } from "./EntryModals";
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
  fmtDate,
  inputClass,
  linkButton,
  money,
  outlineButton,
  primaryButton,
  selectClass,
  textareaClass,
  todayPk,
  useCan,
  useToast,
} from "./shared";

type Draft = { name: string; kind: AccountKind; openingBalance: string; openingDate: string; isDefault: boolean; notes: string };

function AccountModal({ account, onClose, onSaved }: { account: CashAccount | "new" | null; onClose: () => void; onSaved: (message: string) => void }) {
  const editing = account && account !== "new" ? account : null;
  const [draft, setDraft] = useState<Draft>({ name: "", kind: "BANK", openingBalance: "", openingDate: todayPk(), isDefault: false, notes: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setError("");
    setDraft(editing
      ? { name: editing.name, kind: editing.kind, openingBalance: String(editing.openingBalance), openingDate: editing.openingDate, isDefault: editing.isDefault, notes: editing.notes || "" }
      : { name: "", kind: "BANK", openingBalance: "", openingDate: todayPk(), isDefault: false, notes: "" });
  }, [account]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!account) return null;
  const used = (editing?.transactionCount || 0) > 0;

  const save = async () => {
    if (draft.name.trim().length < 2) return setError("Enter the account name");
    if (draft.openingBalance !== "" && Number.isNaN(Number(draft.openingBalance))) return setError("The opening balance must be a number");
    setSaving(true);
    setError("");
    const data = { name: draft.name.trim(), kind: draft.kind, openingBalance: Number(draft.openingBalance || 0), openingDate: draft.openingDate, isDefault: draft.isDefault, notes: draft.notes.trim() || null };
    try {
      if (editing) await roznamchaApi.updateAccount(editing.id, data);
      else await roznamchaApi.createAccount(data);
      onSaved(editing ? "Account updated" : "Account added");
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} className="m-3 max-w-[600px]">
      <div className="max-h-[90vh] overflow-y-auto p-5 sm:p-7">
        <h3 className="mb-4 pr-12 text-xl font-semibold text-gray-800 dark:text-white/90">{editing ? `Edit ${editing.name}` : "Add an account"}</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required><input className={inputClass} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. the bank's name" /></Field>
          <Field label="Type" required hint={used ? "Can't change: the account has transactions" : undefined}>
            <select className={selectClass} value={draft.kind} disabled={used} onChange={(e) => setDraft({ ...draft, kind: e.target.value as AccountKind })}>
              {(["CASH", "BANK", "OTHER"] as AccountKind[]).map((k) => <option key={k} value={k}>{ACCOUNT_KIND_LABEL[k]}</option>)}
            </select>
          </Field>
          <Field label="Opening balance (Rs.)" hint="The money in this account on the starting date">
            <input type="number" inputMode="decimal" className={inputClass} value={draft.openingBalance} onChange={(e) => setDraft({ ...draft, openingBalance: e.target.value })} placeholder="0" />
          </Field>
          <Field label="Starting date" required hint="Transactions before this date are not counted here">
            <input type="date" className={inputClass} max={todayPk()} value={draft.openingDate} onChange={(e) => setDraft({ ...draft, openingDate: e.target.value })} />
          </Field>
          <label className="inline-flex items-center gap-2 text-sm text-gray-700 sm:col-span-2 dark:text-gray-300">
            <input type="checkbox" className="h-4 w-4 rounded border-gray-300" checked={draft.isDefault} onChange={(e) => setDraft({ ...draft, isDefault: e.target.checked })} />
            Main {ACCOUNT_KIND_LABEL[draft.kind].toLowerCase()} account (chosen first, and used for older customer payments by this method)
          </label>
          <Field label="Notes (optional)" className="sm:col-span-2">
            <textarea className={textareaClass} rows={2} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="e.g. account number" />
          </Field>
        </div>
        {editing && <div className="mt-4"><Notice>Changing the opening balance or starting date changes every balance after it. The change is kept in the history.</Notice></div>}
        <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" className={outlineButton} onClick={onClose}>Cancel</button>
          <button type="button" className={primaryButton} disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </Modal>
  );
}

export default function AccountsPage() {
  const can = useCan();
  const toast = useToast();
  const [accounts, setAccounts] = useState<CashAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<CashAccount | "new" | null>(null);
  const [transfer, setTransfer] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAccounts(await roznamchaApi.accounts());
    } catch (e) {
      setError(errorText(e, "Could not load accounts"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const total = (kinds: AccountKind[]) => accounts.filter((a) => kinds.includes(a.kind)).reduce((s, a) => s + (a.balance || 0), 0);

  const act = async (work: () => Promise<unknown>, message: string) => {
    setError("");
    try {
      await work();
      toast.show(message);
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <RoznamchaGate>
      <RoznamchaTabs />
      <PageTitle
        title="Cash & Bank"
        subtitle="Shop cash, bank accounts and wallets. Balances are worked out from every transaction."
        action={
          <div className="flex flex-wrap gap-2">
            {can.create && accounts.length > 1 && <button type="button" className={outlineButton} onClick={() => setTransfer(true)}>⇄ Move money between accounts</button>}
            {can.update && <button type="button" className={primaryButton} onClick={() => setModal("new")}>+ Add account</button>}
          </div>
        }
      />

      <ErrorBox>{error}</ErrorBox>

      {accounts.length > 0 && (
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <Kpi label="Cash in hand" value={money(total(["CASH"]))} tone={total(["CASH"]) < 0 ? "danger" : "accent"} />
          <Kpi label="In bank & wallets" value={money(total(["BANK", "OTHER"]))} />
          <Kpi label="All accounts" value={money(total(["CASH", "BANK", "OTHER"]))} />
        </div>
      )}

      {!loading && accounts.length === 0 && (
        <Notice tone="warning">No accounts yet. Add your shop cash first (type: Cash), with the cash in hand on the starting date.</Notice>
      )}

      <div className={`grid gap-4 md:grid-cols-2 xl:grid-cols-3 ${loading ? "opacity-60" : ""}`}>
        {accounts.map((a) => (
          <Card key={a.id} className={a.isActive ? "" : "opacity-70"}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">{ACCOUNT_KIND_LABEL[a.kind]}{a.isDefault ? " · main" : ""}{a.isActive ? "" : " · closed"}</p>
                <h3 className="mt-0.5 text-lg font-semibold text-gray-900 dark:text-white">{a.name}</h3>
              </div>
              <p className={`text-xl font-bold ${(a.balance || 0) < 0 ? "text-error-700" : "text-gray-900 dark:text-white"}`}>{money(a.balance)}</p>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-y-1.5 text-sm">
              <dt className="text-gray-500">Opening ({fmtDate(a.openingDate)})</dt><dd className="text-right">{money(a.openingBalance)}</dd>
              <dt className="text-gray-500">Money in</dt><dd className="text-right text-success-700 dark:text-success-400">+ {money(a.received)}</dd>
              <dt className="text-gray-500">Money out</dt><dd className="text-right">− {money(a.paid).replace("−", "")}</dd>
              <dt className="text-gray-500">Transactions</dt><dd className="text-right">{a.transactionCount}</dd>
            </dl>
            {a.notes && <p className="mt-3 text-xs text-gray-500">{a.notes}</p>}
            <div className="mt-4 flex flex-wrap gap-3 border-t border-gray-100 pt-3 dark:border-gray-800">
              <Link className={linkButton} href={`/admin/roznamcha/register?accountId=${a.id}&from=${a.openingDate}&to=${todayPk()}`}>History</Link>
              {can.update && <button type="button" className={linkButton} onClick={() => setModal(a)}>Edit</button>}
              {can.update && (
                <button type="button" className={linkButton} onClick={() => void act(() => roznamchaApi.updateAccount(a.id, { isActive: !a.isActive }), a.isActive ? "Account closed" : "Account reopened")}>
                  {a.isActive ? "Close" : "Reopen"}
                </button>
              )}
              {can.update && !a.transactionCount && !a.openingBalance && (
                <button type="button" className="text-sm font-medium text-error-600 hover:underline" onClick={() => { if (window.confirm(`Delete ${a.name}?`)) void act(() => roznamchaApi.deleteAccount(a.id), "Account deleted"); }}>
                  Delete
                </button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <p className="mt-4 text-xs text-gray-500">
        A closed account keeps its history but can&apos;t be chosen for new transactions. Moving money between your own accounts is a transfer: it is not income or an expense.
      </p>

      <AccountModal account={modal} onClose={() => setModal(null)} onSaved={(m) => { toast.show(m); void load(); }} />
      <EntryModal isOpen={transfer} initialKind="TRANSFER" lockKind onClose={() => setTransfer(false)} onSaved={(saved) => { toast.show(`Saved ${saved.ref}`); void load(); }} />
      {toast.node}
    </RoznamchaGate>
  );
}
