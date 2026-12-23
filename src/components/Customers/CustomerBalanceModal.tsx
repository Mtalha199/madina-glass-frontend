"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import Button from "@/components/ui/button/Button";
import DayPicker from "@/components/roznamcha/DayPicker";
import { inputClass, selectClass, todayPk } from "@/components/roznamcha/shared";
import { customersApi, type OpeningBalance } from "@/lib/api/customer";

type Mode =
  | { kind: "create" }
  | { kind: "edit"; customer: { id: number; name: string; phone?: string }; opening: OpeningBalance | null };

const errorText = (err: any, fallback: string) => {
  const message = err?.response?.data?.message;
  return Array.isArray(message) ? message[0] : message || fallback;
};
const cleanAmount = (value: string) => value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
const fmt = (value: number) => `Rs. ${Math.abs(value).toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

/**
 * Adds a customer (optionally with the balance from the old record), or sets
 * an existing customer's previous balance. The previous balance opens their
 * ledger; it is not money received, so the Roznamcha cash does not change.
 */
export default function CustomerBalanceModal({
  isOpen,
  mode,
  canSetBalance,
  onClose,
  onSaved,
}: {
  isOpen: boolean;
  mode: Mode;
  canSetBalance: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState({ name: "", phone: "", address: "", amount: "", direction: "OWES", asOfDate: todayPk(), notes: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const opening = mode.kind === "edit" ? mode.opening : null;
    setForm({
      name: "",
      phone: "",
      address: "",
      amount: opening ? String(Math.abs(opening.amount)) : "",
      direction: opening && opening.amount < 0 ? "ADVANCE" : "OWES",
      asOfDate: opening?.asOfDate || todayPk(),
      notes: opening?.notes || "",
    });
    setError("");
  }, [isOpen, mode]);

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const signed = (Number(form.amount) || 0) * (form.direction === "ADVANCE" ? -1 : 1);

  const save = async (remove = false) => {
    setError("");
    if (mode.kind === "create") {
      if (form.name.trim().length < 2) return setError("Enter the customer name");
      if (form.phone.replace(/\D/g, "").length < 7) return setError("Enter the customer's phone number");
    }
    if (!remove && mode.kind === "edit" && !(Number(form.amount) > 0)) return setError("Enter the previous balance, or press Remove");
    setSaving(true);
    try {
      if (mode.kind === "create") {
        const saved = await customersApi.createCustomer({
          name: form.name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim() || undefined,
          ...(canSetBalance && signed !== 0 ? { previousBalance: signed, asOfDate: form.asOfDate, notes: form.notes.trim() || undefined } : {}),
        });
        onSaved(saved?.openingBalance ? `${saved.name} added with previous balance ${fmt(saved.openingBalance.amount)}${saved.openingBalance.amount < 0 ? " (advance)" : ""}.` : `${saved?.name || "Customer"} added.`);
      } else {
        await customersApi.setOpeningBalance(mode.customer.id, remove ? { amount: 0, asOfDate: todayPk() } : { amount: signed, asOfDate: form.asOfDate, notes: form.notes.trim() || undefined });
        onSaved(remove ? `Previous balance of ${mode.customer.name} removed.` : `Previous balance of ${mode.customer.name} set to ${fmt(signed)}${signed < 0 ? " (advance)" : ""}.`);
      }
      onClose();
    } catch (err) {
      setError(errorText(err, "Could not save. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  const editing = mode.kind === "edit";
  const hasOpening = editing && !!mode.opening;

  return (
    <Modal isOpen={isOpen} onClose={() => { if (!saving) onClose(); }} className="m-4 max-w-[600px]">
      <div className="rounded-3xl bg-white p-6 dark:bg-gray-900 sm:p-8">
        <h2 className="mb-1 pr-10 text-xl font-semibold text-gray-900 dark:text-white">
          {editing ? `Previous balance · ${mode.customer.name}` : "Add customer"}
        </h2>
        <p className="mb-6 text-sm text-gray-500">
          The balance from your old record starts the customer&apos;s ledger. It is not money received, so the Roznamcha cash and bank do not change.
        </p>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {!editing && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Customer name *">
                <input className={inputClass} value={form.name} onChange={(e) => set({ name: e.target.value })} autoFocus />
              </Field>
              <Field label="Phone *" hint="Use the same number you enter on their bills.">
                <input className={inputClass} inputMode="tel" value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="03001234567" />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Address">
                  <input className={inputClass} value={form.address} onChange={(e) => set({ address: e.target.value })} />
                </Field>
              </div>
            </div>
          )}

          {canSetBalance ? (
            <div className={`grid gap-4 sm:grid-cols-2 ${editing ? "" : "rounded-2xl border border-gray-200 p-4 dark:border-gray-800"}`}>
              {!editing && <p className="text-sm font-semibold text-gray-800 sm:col-span-2 dark:text-gray-200">Previous balance (optional)</p>}
              <Field label="Amount (Rs.)">
                <input className={inputClass} inputMode="decimal" value={form.amount} onChange={(e) => set({ amount: cleanAmount(e.target.value) })} placeholder="10000" autoFocus={editing} />
              </Field>
              <Field label="This amount is">
                <select className={selectClass} value={form.direction} onChange={(e) => set({ direction: e.target.value })}>
                  <option value="OWES">Customer owes us</option>
                  <option value="ADVANCE">Advance with us (we owe the customer)</option>
                </select>
              </Field>
              <Field label="Balance as of">
                <DayPicker label="Balance as of" value={form.asOfDate} max={todayPk()} format="j M Y" className="w-full" onChange={(day) => set({ asOfDate: day })} />
              </Field>
              <Field label="Note">
                <input className={inputClass} value={form.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="e.g. from the old register" />
              </Field>
            </div>
          ) : (
            <p className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-600 dark:bg-white/5 dark:text-gray-300">
              Only a user who can edit invoices can enter a previous balance.
            </p>
          )}

          {error && <p role="alert" className="rounded-xl border border-error-200 bg-error-50 px-4 py-2.5 text-sm text-error-700">{error}</p>}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div>
              {hasOpening && (
                <button type="button" disabled={saving} onClick={() => void save(true)} className="text-sm font-medium text-error-600 hover:underline disabled:opacity-50">
                  Remove previous balance
                </button>
              )}
            </div>
            <div className="flex gap-3">
              <Button variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={saving || (editing && !canSetBalance)}>
                {saving ? "Saving…" : editing ? "Save balance" : "Add customer"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
