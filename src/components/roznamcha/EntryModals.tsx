"use client";

import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { roznamchaApi, errorText, type EntryDetail, type EntryKind, type Movement, type PartyType } from "@/lib/api/roznamcha";
import EntryForm from "./EntryForm";
import {
  AttachmentButton,
  ErrorBox,
  FlowTag,
  KIND_LABEL,
  METHOD_LABEL,
  Notice,
  PARTY_LABEL,
  fmtDate,
  fmtDateTime,
  inputClass,
  money,
  outlineButton,
  primaryButton,
  useCan,
} from "./shared";

function Sheet({ isOpen, onClose, title, children, wide = true }: { isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} className={`m-3 ${wide ? "max-w-[860px]" : "max-w-[560px]"}`}>
      <div className="max-h-[90vh] overflow-y-auto rounded-3xl p-5 sm:p-7">
        <h3 className="mb-4 pr-12 text-xl font-semibold text-gray-800 dark:text-white/90">{title}</h3>
        {children}
      </div>
    </Modal>
  );
}

/** Add a new transaction, or edit one (pass `editing`). */
export function EntryModal({ isOpen, onClose, onSaved, initialKind, editing, lockKind, preset }: {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (saved: Movement) => void;
  initialKind?: EntryKind;
  editing?: EntryDetail | null;
  lockKind?: boolean;
  preset?: { partyType: PartyType; partyId: number; partyName: string };
}) {
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={editing ? `Edit ${KIND_LABEL[editing.kind].toLowerCase()} ${editing.ref}` : "Add transaction"}>
      {isOpen && (
        <EntryForm
          key={editing?.ref || initialKind || "new"}
          initialKind={initialKind}
          editing={editing}
          lockKind={lockKind}
          preset={preset}
          onCancel={onClose}
          onSaved={(saved, again) => {
            onSaved(saved);
            if (!again) onClose();
          }}
        />
      )}
    </Sheet>
  );
}

const ACTION_LABEL: Record<string, string> = { CREATE: "Added", UPDATE: "Changed", CANCEL: "Cancelled", DELETE: "Reversed (removed from ledger)" };
const FIELD_LABEL: Record<string, string> = {
  amount: "Amount",
  entryDate: "Date",
  receivedAt: "Date",
  accountId: "Account",
  toAccountId: "To account",
  method: "Method",
  partyName: "Name",
  partyId: "Party",
  categoryId: "Category",
  title: "Title",
  reference: "Reference",
  description: "Description",
  notes: "Description",
  invoiceId: "Invoice",
  attachmentPath: "Receipt",
};

/** What changed between two saved versions, in words. */
function changes(before: Record<string, any> | null, after: Record<string, any> | null) {
  if (!before || !after) return [];
  const out: string[] = [];
  for (const key of Object.keys(FIELD_LABEL)) {
    if (!(key in before) && !(key in after)) continue;
    const a = before[key];
    const b = after[key];
    const norm = (v: any) => (v === null || v === undefined || v === "" ? "—" : key.toLowerCase().includes("date") || key === "receivedAt" ? String(v).slice(0, 10) : String(v));
    if (norm(a) === norm(b)) continue;
    if (key === "receivedAt" && "entryDate" in after) continue;
    out.push(`${FIELD_LABEL[key]}: ${key === "amount" ? money(Number(a)) : norm(a)} → ${key === "amount" ? money(Number(b)) : norm(b)}`);
  }
  return out;
}

/** One transaction: details, its history, and edit / cancel. */
export function EntryDetailModal({ refId, onClose, onChanged }: { refId: string | null; onClose: () => void; onChanged: () => void }) {
  const can = useCan();
  const [detail, setDetail] = useState<EntryDetail | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async (ref: string) => {
    setError("");
    try {
      setDetail(await roznamchaApi.getEntry(ref));
    } catch (e) {
      setError(errorText(e, "Could not load this transaction"));
    }
  };

  useEffect(() => {
    setDetail(null);
    setEditing(false);
    setCancelling(false);
    setReason("");
    if (refId) void load(refId);
  }, [refId]);

  if (!refId) return null;

  if (editing && detail) {
    return (
      <EntryModal
        isOpen
        editing={detail}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          onChanged();
          void load(detail.ref);
        }}
      />
    );
  }

  const cancel = async () => {
    if (!detail) return;
    if (reason.trim().length < 3) return setError("Please write why this is being cancelled");
    setBusy(true);
    setError("");
    try {
      await roznamchaApi.cancelEntry(detail.ref, reason.trim());
      onChanged();
      setCancelling(false);
      await load(detail.ref);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const rows: [string, React.ReactNode][] = detail
    ? ([
        ["Transaction ID", <span key="id" className="font-mono">{detail.ref}</span>],
        ["Date", fmtDate(detail.date, true)],
        ["Type", <FlowTag key="t" kind={detail.kind} cancelled={detail.status === "CANCELLED"} />],
        ["Amount", <span key="a" className="text-lg font-semibold">{money(detail.amount)}</span>],
        detail.partyName ? [detail.partyType ? PARTY_LABEL[detail.partyType] : "Paid to", detail.partyName] : null,
        detail.categoryName ? ["Category", detail.categoryName] : null,
        detail.title ? ["Title", detail.title] : null,
        detail.kind === "TRANSFER" ? ["Accounts", `${detail.accountName || "—"} → ${detail.toAccountName || "—"}`] : detail.kind !== "BILL" ? ["Account", <span key="acc">{detail.accountName || "Not set"}{detail.accountAssumed ? <span className="text-gray-500"> (from payment method)</span> : null}</span>] : null,
        detail.method ? ["Method", METHOD_LABEL[detail.method] || detail.method] : null,
        detail.invoiceNumber ? ["Invoice", detail.invoiceNumber] : null,
        detail.reference ? ["Reference", detail.reference] : null,
        detail.description ? ["Description", detail.description] : null,
        detail.attachmentPath ? ["Receipt", <AttachmentButton key="r" path={detail.attachmentPath} />] : null,
        detail.createdByName ? ["Entered by", detail.createdByName] : null,
      ].filter(Boolean) as [string, React.ReactNode][])
    : [];

  return (
    <Sheet isOpen onClose={onClose} title={detail ? `${KIND_LABEL[detail.kind]} — ${money(detail.amount)}` : "Transaction"} wide={false}>
      {!detail && !error && <div className="h-48 animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />}
      <ErrorBox>{!cancelling && error}</ErrorBox>
      {detail && (
        <div className="space-y-5">
          {detail.status === "CANCELLED" && (
            <Notice tone="warning">
              <b>Cancelled.</b> {detail.cancelReason ? `Reason: ${detail.cancelReason}.` : ""} It no longer counts in any balance or ledger, but stays here for the record.
            </Notice>
          )}
          {(detail.source === "GLASS_INVOICE" || detail.source === "ALUMINIUM_INVOICE") && (
            <Notice>This is the amount paid when the invoice was made. To change it, edit the invoice. It is counted in Shop Cash.</Notice>
          )}
          <dl className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
            {rows.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[140px_1fr] gap-3 px-4 py-2.5 text-sm">
                <dt className="text-gray-500 dark:text-gray-400">{label}</dt>
                <dd className="text-gray-900 dark:text-gray-100">{value}</dd>
              </div>
            ))}
          </dl>

          {detail.history.length > 0 && (
            <div>
              <h4 className="mb-2 text-sm font-semibold text-gray-800 dark:text-gray-200">History</h4>
              <ol className="space-y-2">
                {detail.history.map((h) => {
                  const diff = changes(h.before, h.after);
                  return (
                    <li key={h.id} className="rounded-lg bg-gray-50 px-3 py-2 text-sm dark:bg-white/[0.03]">
                      <p className="text-gray-800 dark:text-gray-200">
                        <b>{ACTION_LABEL[h.action] || h.action}</b> by {h.adminName || "someone"} · <span className="text-gray-500">{fmtDateTime(h.createdAt)}</span>
                      </p>
                      {h.reason && <p className="text-gray-600 dark:text-gray-400">Reason: {h.reason}</p>}
                      {diff.length > 0 && <ul className="mt-1 list-disc pl-5 text-gray-600 dark:text-gray-400">{diff.map((d) => <li key={d}>{d}</li>)}</ul>}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {cancelling ? (
            <div className="space-y-3 rounded-xl border border-gray-200 p-4 dark:border-gray-800">
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Cancelling reverses this transaction everywhere (balances{detail.partyType ? " and the party's ledger" : ""}). The record and your reason are kept.
              </p>
              <input className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why? e.g. Entered twice" autoFocus />
              <ErrorBox>{error}</ErrorBox>
              <div className="flex justify-end gap-2">
                <button type="button" className={outlineButton} onClick={() => setCancelling(false)}>Keep it</button>
                <button type="button" className={primaryButton} disabled={busy} onClick={() => void cancel()}>{busy ? "Cancelling…" : "Cancel transaction"}</button>
              </div>
            </div>
          ) : (
            detail.status === "ACTIVE" && detail.editable && (can.update || can.cancel) && (
              <div className="flex flex-wrap justify-end gap-2 border-t border-gray-100 pt-4 dark:border-gray-800">
                {can.cancel && <button type="button" className={outlineButton} onClick={() => setCancelling(true)}>Cancel transaction…</button>}
                {can.update && <button type="button" className={primaryButton} onClick={() => setEditing(true)}>Edit</button>}
              </div>
            )
          )}
        </div>
      )}
    </Sheet>
  );
}
