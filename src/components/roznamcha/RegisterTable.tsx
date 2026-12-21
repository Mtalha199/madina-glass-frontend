"use client";

import React from "react";
import type { CashAccount, RegisterRow } from "@/lib/api/roznamcha";
import { Empty, FlowTag, METHOD_LABEL, PARTY_LABEL, fmtDate, money, td, th } from "./shared";

export function describe(row: RegisterRow, accounts: { id: number; name: string }[]) {
  const name = (id: number | null) => accounts.find((a) => a.id === id)?.name || "—";
  if (row.kind === "OPENING") return row.title || "Opening balance";
  if (row.kind === "TRANSFER") return `Transfer: ${name(row.accountId)} → ${name(row.toAccountId)}`;
  if (row.kind === "EXPENSE") return [row.categoryName, row.title].filter(Boolean).join(" — ") || "Expense";
  if (row.title) return row.title;
  if (row.kind === "RECEIPT") return row.partyType ? `Received from ${PARTY_LABEL[row.partyType].toLowerCase()}` : "Money received";
  if (row.partyType === "CUSTOMER") return "Refund to customer";
  return row.partyType ? `Payment to ${PARTY_LABEL[row.partyType].toLowerCase()}` : "Money paid";
}

/** The register: one row per transaction with a running balance. Click a row to see it. */
export default function RegisterTable({
  rows,
  accounts,
  openingBalance,
  closingBalance,
  showDate = true,
  onOpen,
  emptyText = "No transactions.",
  expensesOnly = false,
}: {
  rows: RegisterRow[];
  accounts: Pick<CashAccount, "id" | "name">[];
  openingBalance?: number;
  closingBalance?: number;
  showDate?: boolean;
  onOpen: (ref: string) => void;
  emptyText?: string;
  /** Expense lists: one Amount column, no Received or running Balance (those belong to the register). */
  expensesOnly?: boolean;
}) {
  const cols = (showDate ? 4 : 3) + (expensesOnly ? 1 : 3);
  return (
    <>
    {/* Phones: one card per transaction */}
    <ul className="divide-y divide-gray-100 border-y border-gray-200 md:hidden dark:divide-gray-800 dark:border-gray-800">
      {openingBalance !== undefined && (
        <li className="flex justify-between bg-brand-50/40 px-4 py-3 text-sm font-medium dark:bg-brand-500/5"><span>Opening balance</span><span>{money(openingBalance)}</span></li>
      )}
      {rows.length === 0 && <li><Empty>{emptyText}</Empty></li>}
      {rows.map((row) => {
        const cancelled = row.status === "CANCELLED";
        return (
          <li key={row.ref}>
            <button type="button" disabled={row.kind === "OPENING"} onClick={() => onOpen(row.ref)} className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left ${cancelled ? "opacity-60" : ""}`}>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-1.5"><FlowTag kind={row.kind} cancelled={cancelled} />{showDate && <span className="text-xs text-gray-500">{fmtDate(row.date)}</span>}</span>
                <span className={`mt-1 block truncate text-sm font-medium text-gray-900 dark:text-gray-100 ${cancelled ? "line-through" : ""}`}>{describe(row, accounts)}</span>
                <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{[row.partyName, row.method ? METHOD_LABEL[row.method] || row.method : null, row.ref].filter(Boolean).join(" · ")}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className={`block text-sm font-semibold ${row.received ? "text-success-700 dark:text-success-400" : "text-gray-900 dark:text-gray-100"}`}>
                  {row.received ? `+ ${money(row.received)}` : row.paid ? `− ${money(row.paid)}` : money(row.amount)}
                </span>
                {!expensesOnly && <span className={`block text-xs ${row.balance < 0 ? "text-error-700" : "text-gray-500"}`}>Bal. {money(row.balance)}</span>}
              </span>
            </button>
          </li>
        );
      })}
      {closingBalance !== undefined && rows.length > 0 && (
        <li className="flex justify-between bg-brand-50/40 px-4 py-3 text-sm font-medium dark:bg-brand-500/5"><span>Closing balance</span><span>{money(closingBalance)}</span></li>
      )}
    </ul>
    <div className="hidden overflow-x-auto md:block">
      <table className={`w-full border-collapse ${expensesOnly ? "min-w-[720px]" : "min-w-[860px]"}`}>
        <thead className="border-y border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-white/[0.02]">
          <tr>
            {showDate && <th className={th}>Date</th>}
            <th className={th}>Description</th>
            <th className={th}>Party / Person</th>
            <th className={th}>Method</th>
            {!expensesOnly && <th className={`${th} text-right`}>Received</th>}
            <th className={`${th} text-right`}>{expensesOnly ? "Amount" : "Paid"}</th>
            {!expensesOnly && <th className={`${th} text-right`}>Balance</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {openingBalance !== undefined && (
            <tr className="bg-brand-50/40 dark:bg-brand-500/5">
              <td className={`${td} font-medium`} colSpan={showDate ? 6 : 5}>Opening balance</td>
              <td className={`${td} text-right font-semibold ${openingBalance < 0 ? "text-error-700 dark:text-error-400" : ""}`}>{money(openingBalance)}</td>
            </tr>
          )}
          {rows.length === 0 && (
            <tr>
              <td colSpan={cols}><Empty>{emptyText}</Empty></td>
            </tr>
          )}
          {rows.map((row) => {
            const cancelled = row.status === "CANCELLED";
            const clickable = row.kind !== "OPENING";
            return (
              <tr
                key={row.ref}
                onClick={clickable ? () => onOpen(row.ref) : undefined}
                onKeyDown={clickable ? (e) => { if (e.key === "Enter") onOpen(row.ref); } : undefined}
                tabIndex={clickable ? 0 : undefined}
                className={`${clickable ? "cursor-pointer hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden dark:hover:bg-white/[0.03] dark:focus:bg-white/[0.03]" : ""} ${cancelled ? "opacity-60" : ""}`}
              >
                {showDate && <td className={`${td} whitespace-nowrap`}>{fmtDate(row.date)}</td>}
                <td className={td}>
                  <div className="flex flex-wrap items-center gap-2">
                    <FlowTag kind={row.kind} cancelled={cancelled} />
                    <span className={`font-medium ${cancelled ? "line-through" : ""}`}>{describe(row, accounts)}</span>
                    {row.attachmentPath && <span title="Has a receipt picture" aria-label="Has a receipt picture">📎</span>}
                  </div>
                  <div className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    <span className="font-mono">{row.ref}</span>
                    {row.description ? ` · ${row.description}` : ""}
                    {row.reference ? ` · Ref ${row.reference}` : ""}
                    {cancelled && row.cancelReason ? ` · Cancelled: ${row.cancelReason}` : ""}
                    {row.internalTransfer ? " · between your own accounts" : ""}
                    {row.unassigned ? " · no account set — not counted in balances" : ""}
                  </div>
                </td>
                <td className={td}>
                  {row.partyName ? (
                    <>
                      <div>{row.partyName}</div>
                      {row.partyType && <div className="text-xs text-gray-500 dark:text-gray-400">{PARTY_LABEL[row.partyType]}</div>}
                    </>
                  ) : "—"}
                </td>
                <td className={td}>{row.method ? METHOD_LABEL[row.method] || row.method : "—"}</td>
                {!expensesOnly && (
                  <td className={`${td} text-right font-medium whitespace-nowrap text-success-700 dark:text-success-400`}>
                    {row.received ? `+ ${money(row.received)}` : row.internalTransfer ? <span className="text-gray-500">{money(row.amount)}</span> : ""}
                  </td>
                )}
                <td className={`${td} text-right font-medium whitespace-nowrap text-gray-900 dark:text-gray-100`}>
                  {expensesOnly
                    ? cancelled || row.unassigned ? <span className="text-gray-500">{money(row.amount)}</span> : money(row.paid || row.amount)
                    : row.paid ? `− ${money(row.paid).replace("−", "")}` : cancelled || row.unassigned ? <span className="text-gray-500">{money(row.amount)}</span> : ""}
                </td>
                {!expensesOnly && <td className={`${td} text-right whitespace-nowrap font-semibold ${row.balance < 0 ? "text-error-700 dark:text-error-400" : ""}`}>{money(row.balance)}</td>}
              </tr>
            );
          })}
          {closingBalance !== undefined && rows.length > 0 && (
            <tr className="bg-brand-50/40 dark:bg-brand-500/5">
              <td className={`${td} font-medium`} colSpan={showDate ? 6 : 5}>Closing balance</td>
              <td className={`${td} text-right font-semibold ${closingBalance < 0 ? "text-error-700 dark:text-error-400" : ""}`}>{money(closingBalance)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
    </>
  );
}
