"use client";
import React, { useEffect, useState } from "react";
import { invoicesApi } from "@/lib/api/invoice";

const TYPE_LABEL: Record<string, string> = {
  OPENING: "Previous balance",
  INVOICE: "Glass bill",
  INVOICE_PAYMENT: "Paid at billing",
  ALUMINIUM_INVOICE: "Aluminium bill",
  ALUMINIUM_INVOICE_PAYMENT: "Paid at billing",
  PAYMENT: "Received",
  REFUND: "Paid back",
};

const money = (value: number) => `Rs. ${Math.abs(Number(value || 0)).toLocaleString()}`;

/**
 * The customer's statement in this branch, from the same ledger as the
 * customer page: bills, money received (also from the Roznamcha) and refunds.
 */
export default function CustomerStatement({ customerId, phone }: { customerId?: number | string; phone?: string }) {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const id = Number(customerId || 0);
    const typedPhone = String(phone || "").trim();
    if (!id && !typedPhone) {
      setRows([]);
      setMessage("Select the customer or enter the phone number to see the statement.");
      return;
    }
    setLoading(true);
    setMessage(null);
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        let found = id;
        if (!found) {
          const res = await invoicesApi.getCustomerHistory(typedPhone);
          found = Number((res?.data || res)?.id || 0);
        }
        if (!found) {
          if (!cancelled) { setRows([]); setMessage("No previous records for this customer in this branch."); }
          return;
        }
        const res = await invoicesApi.getCustomerLedger(found);
        const list = (res?.data || res)?.rows || [];
        if (!cancelled) {
          setRows(list);
          setMessage(list.length ? null : "No previous records for this customer in this branch.");
        }
      } catch (error: any) {
        if (cancelled) return;
        setRows([]);
        setMessage(error?.response?.status === 404 ? "No previous records for this customer in this branch." : "Unable to load the customer statement.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [customerId, phone]);

  const debit = rows.reduce((acc, r) => acc + Number(r.debit || 0), 0);
  const credit = rows.reduce((acc, r) => acc + Number(r.credit || 0), 0);
  const balance = debit - credit;

  return (
    <div className="space-y-4 rounded-xl border border-gray-200 p-4 dark:border-gray-800">
      <div className="flex items-center justify-between">
        <h5 className="text-sm font-semibold text-brand-500">Customer statement</h5>
        {loading && <span className="text-xs text-gray-500">Loading...</span>}
      </div>
      {message && !loading && <p className="text-xs text-gray-500">{message}</p>}
      {!loading && rows.length > 0 && (
        <>
          <div className="max-h-56 overflow-auto rounded-lg border border-gray-200 dark:border-gray-800">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-gray-50 dark:bg-gray-800">
                <tr>
                  <th className="p-2 text-left">Date</th>
                  <th className="p-2 text-left">Entry</th>
                  <th className="p-2 text-left">Ref</th>
                  <th className="p-2 text-right">Debit</th>
                  <th className="p-2 text-right">Credit</th>
                  <th className="p-2 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr key={`${row.type}-${row.ref}-${idx}`} className="border-t border-gray-100 dark:border-gray-800">
                    <td className="p-2">{new Date(row.date).toLocaleDateString()}</td>
                    <td className="p-2">{TYPE_LABEL[row.type] || row.type}{row.method && row.type === "PAYMENT" ? ` · ${row.method}` : ""}</td>
                    <td className="p-2 font-medium">{row.ref}</td>
                    <td className="p-2 text-right">{Number(row.debit) ? money(row.debit) : "—"}</td>
                    <td className="p-2 text-right">{Number(row.credit) ? money(row.credit) : "—"}</td>
                    <td className="p-2 text-right font-semibold">{money(row.runningBalance)}{Number(row.runningBalance) < 0 ? " plus" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-lg bg-gray-50 p-3 text-sm dark:bg-white/5">
              <p className="text-xs text-gray-500">Total billed</p>
              <p className="font-semibold text-gray-900 dark:text-white">{money(debit)}</p>
            </div>
            <div className="rounded-lg bg-gray-50 p-3 text-sm dark:bg-white/5">
              <p className="text-xs text-gray-500">Total received</p>
              <p className="font-semibold text-gray-900 dark:text-white">{money(credit)}</p>
            </div>
            <div className="rounded-lg bg-brand-50 p-3 text-sm dark:bg-brand-500/10">
              <p className="text-xs text-gray-500">{balance > 0 ? "Balance due" : balance < 0 ? "Customer in plus" : "Balance"}</p>
              <p className="font-semibold text-brand-500">{money(balance)}</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
