"use client";
import React, { useEffect, useState } from "react";
import Label from "@/components/form/Label";
import { glassRatesApi, PaymentAccount } from "@/lib/api/glassRates";

/** Terms & Conditions under the glass lines; printed at the bottom of the bill. */
export function TermsBox({ value, onChange, id = "bill-terms" }: { value: string; onChange: (value: string) => void; id?: string }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Terms &amp; Conditions</Label>
      <textarea
        id={id}
        rows={5}
        className="w-full rounded-xl border border-gray-300 bg-transparent px-4 py-3 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:text-white/90"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="text-xs text-gray-500 dark:text-gray-400">Printed at the bottom of the quotation and the customer invoice.</p>
    </div>
  );
}

/** The open branch's Cash & Bank accounts. */
export function usePaymentAccounts(active = true) {
  const [accounts, setAccounts] = useState<PaymentAccount[]>([]);
  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    glassRatesApi
      .paymentAccounts()
      .then((list) => { if (!cancelled) setAccounts(Array.isArray(list) ? list : []); })
      .catch(() => { if (!cancelled) setAccounts([]); });
    return () => { cancelled = true; };
  }, [active]);
  return accounts;
}

/** "acc:<id>" for an account, "m:<METHOD>" when the branch has no accounts yet. */
export type ReceivedIn = string;

export function defaultReceivedIn(accounts: PaymentAccount[]): ReceivedIn {
  const cash = accounts.find((a) => a.kind === "CASH" && a.isDefault) || accounts.find((a) => a.kind === "CASH") || accounts[0];
  return cash ? `acc:${cash.id}` : "m:CASH";
}

/** The payment fields the server takes for a chosen "Received in". */
export function receivedInPayload(value: ReceivedIn) {
  if (value.startsWith("acc:")) return { paymentAccountId: Number(value.slice(4)) };
  return { paymentMethod: value.startsWith("m:") ? value.slice(2) : "CASH" };
}

const KIND_LABEL: Record<string, string> = { CASH: "Cash", BANK: "Bank", OTHER: "Other" };

export function ReceivedInSelect({ accounts, value, onChange, id = "received-in" }: { accounts: PaymentAccount[]; value: ReceivedIn; onChange: (value: ReceivedIn) => void; id?: string }) {
  return (
    <select
      id={id}
      aria-label="Received in"
      className="h-9 w-44 rounded-md border border-gray-300 bg-white px-2 text-sm text-gray-900 focus:border-brand-300 focus:outline-hidden focus:ring-2 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {accounts.length > 0
        ? accounts.map((a) => <option key={a.id} value={`acc:${a.id}`}>{a.name} ({KIND_LABEL[a.kind] || a.kind})</option>)
        : [
            <option key="cash" value="m:CASH">Cash</option>,
            <option key="bank" value="m:BANK">Bank</option>,
            <option key="online" value="m:ONLINE">Online</option>,
            <option key="cheque" value="m:CHEQUE">Cheque</option>,
          ]}
    </select>
  );
}
