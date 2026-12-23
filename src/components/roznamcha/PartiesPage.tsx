"use client";

import { useSearchParams } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { roznamchaApi, errorText, type EntryKind, type PartyLedger, type PartySummary, type PartyType } from "@/lib/api/roznamcha";
import { EntryDetailModal, EntryModal } from "./EntryModals";
import { useRoznamchaBook } from "./BookContext";
import { PrintableReport, downloadExcel, downloadPdf, type ExportTable } from "./exports";
import {
  Card,
  Empty,
  ErrorBox,
  Field,
  KIND_LABEL,
  PARTY_LABEL,
  METHOD_LABEL,
  PageTitle,
  RoznamchaGate,
  RoznamchaTabs,
  fmtDate,
  inputClass,
  linkButton,
  money,
  outlineButton,
  primaryButton,
  td,
  th,
  useCan,
  useToast,
} from "./shared";

const TYPES: { key: PartyType; label: string; one: string }[] = [
  { key: "CUSTOMER", label: "Customers", one: "customer" },
  { key: "COMPANY", label: "Aluminium Companies", one: "company" },
  { key: "SUPPLIER", label: "Suppliers", one: "supplier" },
  { key: "LABOUR", label: "Labour", one: "labour person" },
  { key: "OTHER", label: "Others", one: "person" },
];

const ROW_LABEL: Record<string, string> = {
  OPENING: "Previous balance",
  INVOICE: "Glass invoice",
  INVOICE_PAYMENT: "Paid at billing",
  ALUMINIUM_INVOICE: "Aluminium invoice",
  ALUMINIUM_INVOICE_PAYMENT: "Paid at billing",
  PAYMENT: "Payment received",
  REFUND: "Refund paid",
};

/** "You owe" / "They owe" wording for a balance. */
function owed(type: PartyType, balance: number) {
  if (Math.abs(balance) < 0.5) return { text: "Settled", tone: "text-gray-500" };
  if (type === "CUSTOMER") return balance > 0 ? { text: `Owes you ${money(balance)}`, tone: "text-gray-900 dark:text-white" } : { text: `You owe ${money(-balance)} (advance)`, tone: "text-gray-900 dark:text-white" };
  return balance > 0 ? { text: `You owe ${money(balance)}`, tone: "text-gray-900 dark:text-white" } : { text: `Owes you ${money(-balance)} (advance)`, tone: "text-gray-900 dark:text-white" };
}

function PersonModal({ type, person, onClose, onSaved }: { type: PartyType; person: PartySummary | "new" | null; onClose: () => void; onSaved: (message: string) => void }) {
  const editing = person && person !== "new" ? person : null;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    setName(editing?.name || "");
    setPhone(editing?.phone || "");
    setNotes(editing?.notes || "");
    setError("");
  }, [person]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!person) return null;
  const save = async () => {
    if (name.trim().length < 2) return setError("Enter the name");
    try {
      if (editing) await roznamchaApi.updateParty(editing.id, { name: name.trim(), phone: phone.trim() || null, notes: notes.trim() || null });
      else await roznamchaApi.createParty({ kind: type as "SUPPLIER" | "LABOUR" | "OTHER", name: name.trim(), phone: phone.trim() || undefined, notes: notes.trim() || undefined });
      onSaved(editing ? "Saved" : "Added");
      onClose();
    } catch (e) {
      setError(errorText(e));
    }
  };
  const one = TYPES.find((t) => t.key === type)!.one;
  return (
    <Modal isOpen onClose={onClose} className="m-3 max-w-[520px]">
      <div className="p-5 sm:p-7">
        <h3 className="mb-4 pr-12 text-xl font-semibold text-gray-800 dark:text-white/90">{editing ? `Edit ${editing.name}` : `Add a ${one}`}</h3>
        <div className="space-y-4">
          <Field label="Name" required><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Phone (optional)"><input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" /></Field>
          <Field label="Notes (optional)"><input className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
          <ErrorBox>{error}</ErrorBox>
          <div className="flex justify-end gap-3">
            <button type="button" className={outlineButton} onClick={onClose}>Cancel</button>
            <button type="button" className={primaryButton} onClick={() => void save()}>Save</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function LedgerView({ type, id, onBack }: { type: PartyType; id: number; onBack: () => void }) {
  const can = useCan();
  const toast = useToast();
  const [ledger, setLedger] = useState<PartyLedger | null>(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState<EntryKind | null>(null);
  const [openRef, setOpenRef] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      setLedger(await roznamchaApi.partyLedger(type, id));
    } catch (e) {
      setError(errorText(e, "Could not load the ledger"));
    }
  }, [type, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const isCustomer = type === "CUSTOMER";
  const severalBooks = (useRoznamchaBook()?.books.length || 0) > 1;
  const balance = ledger?.totals.balance || 0;
  const status = owed(type, balance);
  const openable = (ref: string) => /^(RZ|PAY)-\d+$/.test(ref);

  const table: ExportTable | null = ledger ? {
    title: "Ledger",
    columns: isCustomer
      ? [{ label: "Date" }, { label: "Details" }, { label: "Bill / Refund", numeric: true }, { label: "Received", numeric: true }, { label: "Balance", numeric: true }]
      : [{ label: "Date" }, { label: "Details" }, { label: "Bill (owed)", numeric: true }, { label: "Paid", numeric: true }, { label: "Received", numeric: true }, { label: "Balance", numeric: true }],
    rows: ledger.rows.map((r) => isCustomer
      ? [fmtDate(r.date), `${ROW_LABEL[r.type] || r.type}${r.ref ? ` · ${r.ref}` : ""}${r.description && r.description !== r.ref ? ` — ${r.description}` : ""}`, r.debit || null, r.credit || null, r.balance]
      : [fmtDate(r.date), `${KIND_LABEL[r.type as EntryKind] || r.type} · ${r.ref}${r.description ? ` — ${r.description}` : ""}`, r.billed || null, r.paid || null, r.received || null, r.balance]),
  } : null;
  const fileName = ledger ? `ledger-${ledger.party.name.replace(/\W+/g, "-").toLowerCase()}` : "ledger";

  return (
    <div>
      <button type="button" className={`${linkButton} mb-4`} onClick={onBack}>← All {TYPES.find((t) => t.key === type)!.label.toLowerCase()}</button>
      <ErrorBox>{error}</ErrorBox>
      {!ledger && !error && <div className="h-64 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />}
      {ledger && table && (
        <>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{ledger.party.name}</h2>
              <p className="text-sm text-gray-500">{PARTY_LABEL[type]}{ledger.party.phone ? ` · ${ledger.party.phone}` : ""}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={outlineButton} onClick={() => void downloadExcel(fileName, [table])}>Excel</button>
              <button type="button" className={outlineButton} onClick={() => void downloadPdf(document.getElementById("roznamcha-ledger-sheet"), fileName)}>PDF</button>
              {can.create && !isCustomer && <button type="button" className={outlineButton} onClick={() => setAdding("BILL")}>+ Bill / amount owed</button>}
              {can.create && type !== "LABOUR" && <button type="button" className={isCustomer ? primaryButton : outlineButton} onClick={() => setAdding("RECEIPT")}>↓ Money received</button>}
              {can.create && !isCustomer && <button type="button" className={primaryButton} onClick={() => setAdding("PAYMENT")}>↑ {type === "LABOUR" ? "Pay labour" : "Money paid"}</button>}
            </div>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(isCustomer
              ? [["Billed (invoices + refunds)", money(ledger.totals.billed)], ["Received", money(ledger.totals.received)], ["Balance", status.text]]
              : [["Bills (owed)", money(ledger.totals.billed)], ["Paid to them", money(ledger.totals.paid)], ["Received from them", money(ledger.totals.received)], ["Balance", status.text]]
            ).map(([label, value]) => (
              <div key={label} className="rounded-xl border border-gray-200 bg-white px-4 py-3 dark:border-gray-800 dark:bg-white/[0.03]">
                <p className="text-xs font-medium text-gray-600 dark:text-gray-400">{label}</p>
                <p className="mt-0.5 text-lg font-bold text-gray-900 dark:text-white">{value}</p>
              </div>
            ))}
          </div>

          <Card
            padded={false}
            title="Ledger"
            description={isCustomer
              ? `Glass and aluminium invoices, payments and refunds. Payments added here or on the customer page are the same record.${severalBooks ? " Only this branch's bills, payments and refunds are here." : ""}`
              : "Click a row to see or change it."}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px]">
                <thead className="border-y border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-white/[0.02]">
                  <tr>
                    <th className={th}>Date</th>
                    <th className={th}>Details</th>
                    {isCustomer ? (
                      <>
                        <th className={`${th} text-right`}>Bill / Refund</th>
                        <th className={`${th} text-right`}>Received</th>
                      </>
                    ) : (
                      <>
                        <th className={`${th} text-right`}>Bill (owed)</th>
                        <th className={`${th} text-right`}>Paid</th>
                        <th className={`${th} text-right`}>Received</th>
                      </>
                    )}
                    <th className={`${th} text-right`}>Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {ledger.rows.length === 0 && <tr><td colSpan={6}><Empty>No transactions yet.</Empty></td></tr>}
                  {ledger.rows.map((r, i) => (
                    <tr
                      key={`${r.ref}-${i}`}
                      onClick={openable(r.ref) ? () => setOpenRef(r.ref) : undefined}
                      className={openable(r.ref) ? "cursor-pointer hover:bg-gray-50 dark:hover:bg-white/[0.03]" : ""}
                    >
                      <td className={`${td} whitespace-nowrap`}>{fmtDate(r.date)}</td>
                      <td className={td}>
                        <span className="font-medium">{isCustomer ? ROW_LABEL[r.type] || r.type : KIND_LABEL[r.type as EntryKind] || r.type}</span>
                        {r.ref && <span className="ml-2 font-mono text-xs text-gray-500">{r.ref}</span>}
                        {(r.description && r.description !== r.ref) || r.method ? (
                          <div className="text-xs text-gray-500">{[r.description !== r.ref ? r.description : null, r.method && r.method !== "INVOICE" ? METHOD_LABEL[r.method] || r.method : null, r.accountName].filter(Boolean).join(" · ")}</div>
                        ) : null}
                      </td>
                      {isCustomer ? (
                        <>
                          <td className={`${td} text-right`}>{r.debit ? money(r.debit) : ""}</td>
                          <td className={`${td} text-right text-success-700 dark:text-success-400`}>{r.credit ? money(r.credit) : ""}</td>
                        </>
                      ) : (
                        <>
                          <td className={`${td} text-right`}>{r.billed ? money(r.billed) : ""}</td>
                          <td className={`${td} text-right`}>{r.paid ? money(r.paid) : ""}</td>
                          <td className={`${td} text-right text-success-700 dark:text-success-400`}>{r.received ? money(r.received) : ""}</td>
                        </>
                      )}
                      <td className={`${td} text-right font-semibold`}>{money(r.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <PrintableReport
            id="roznamcha-ledger-sheet"
            title="Ledger"
            number={ledger.party.name}
            subtitle={`${PARTY_LABEL[type]}${ledger.party.phone ? ` · ${ledger.party.phone}` : ""} · ${status.text}`}
            tables={[table]}
          />
        </>
      )}

      {ledger && (
        <EntryModal
          isOpen={adding !== null}
          initialKind={adding || undefined}
          lockKind
          preset={{ partyType: type, partyId: id, partyName: ledger.party.name }}
          onClose={() => setAdding(null)}
          onSaved={(saved) => { toast.show(`Saved ${saved.ref}`); void load(); }}
        />
      )}
      <EntryDetailModal refId={openRef} onClose={() => setOpenRef(null)} onChanged={() => void load()} />
      {toast.node}
    </div>
  );
}

export default function PartiesPage() {
  const params = useSearchParams();
  const can = useCan();
  const toast = useToast();
  const initialType = (TYPES.find((t) => t.key === params.get("type"))?.key || "COMPANY") as PartyType;
  const [type, setType] = useState<PartyType>(initialType);
  const [openId, setOpenId] = useState<number | null>(params.get("id") ? Number(params.get("id")) : null);
  const [rows, setRows] = useState<PartySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [person, setPerson] = useState<PartySummary | "new" | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRows(await roznamchaApi.parties(type));
    } catch (e) {
      setError(errorText(e, "Could not load"));
    } finally {
      setLoading(false);
    }
  }, [type]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .filter((r) => !q || r.name.toLowerCase().includes(q) || (r.phone || "").includes(q))
      .filter((r) => !onlyOpen || Math.abs(r.balance) >= 0.5)
      .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance) || a.name.localeCompare(b.name));
  }, [rows, search, onlyOpen]);

  const own = type === "SUPPLIER" || type === "LABOUR" || type === "OTHER";
  const isCustomer = type === "CUSTOMER";
  const severalBooks = (useRoznamchaBook()?.books.length || 0) > 1;
  const totalOwed = rows.reduce((s, r) => s + (r.balance > 0 ? r.balance : 0), 0);

  return (
    <RoznamchaGate>
      <RoznamchaTabs />
      {openId ? (
        <LedgerView type={type} id={openId} onBack={() => { setOpenId(null); void load(); }} />
      ) : (
        <>
          <PageTitle
            title="Party Ledger"
            subtitle="Everyone money moves with: what was billed, paid and received, and what is still owed."
            action={own && can.create && <button type="button" className={primaryButton} onClick={() => setPerson("new")}>+ Add {TYPES.find((t) => t.key === type)!.one}</button>}
          />
          <div role="tablist" className="mb-4 flex flex-wrap gap-2">
            {TYPES.map((t) => (
              <button key={t.key} type="button" role="tab" aria-selected={type === t.key} onClick={() => { setType(t.key); setSearch(""); }} className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${type === t.key ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300"}`}>
                {t.label}
              </button>
            ))}
          </div>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <input type="search" className={`${inputClass} max-w-sm`} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or phone" />
            <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              <input type="checkbox" className="h-4 w-4 rounded border-gray-300" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />
              Only with a balance
            </label>
            <span className="ml-auto text-sm text-gray-600 dark:text-gray-400">{isCustomer ? "Customers owe you" : "You owe"}: <b className="text-gray-900 dark:text-white">{money(totalOwed)}</b></span>
          </div>
          <ErrorBox>{error}</ErrorBox>
          <Card padded={false} className={loading ? "opacity-60" : ""}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px]">
                <thead className="border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-white/[0.02]">
                  <tr>
                    <th className={th}>Name</th>
                    <th className={`${th} text-right`}>{isCustomer ? "Invoiced" : "Bills"}</th>
                    <th className={`${th} text-right`}>{isCustomer && severalBooks ? "Received here" : "Received"}</th>
                    <th className={`${th} text-right`}>{isCustomer ? (severalBooks ? "Refunded here" : "Refunded") : "Paid"}</th>
                    <th className={`${th} text-right`}>Balance</th>
                    <th className={th}>Last</th>
                    <th className={`${th} text-right`}></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {!loading && visible.length === 0 && <tr><td colSpan={7}><Empty>{rows.length ? "No one matches." : own ? "No one added yet. They are added when you first pay them, or with the button above." : "No one yet."}</Empty></td></tr>}
                  {visible.map((r) => {
                    const status = owed(type, r.balance);
                    return (
                      <tr key={r.id} className={`cursor-pointer hover:bg-gray-50 dark:hover:bg-white/[0.03] ${r.isActive ? "" : "opacity-60"}`} onClick={() => setOpenId(r.id)}>
                        <td className={td}>
                          <span className="font-medium">{r.name}</span>
                          {r.phone && <span className="block text-xs text-gray-500">{r.phone}</span>}
                        </td>
                        <td className={`${td} text-right`}>{money(r.billed)}</td>
                        <td className={`${td} text-right`}>{money(r.received)}</td>
                        <td className={`${td} text-right`}>{money(r.paid)}</td>
                        <td className={`${td} text-right font-semibold ${status.tone}`}>{status.text}</td>
                        <td className={`${td} whitespace-nowrap`}>{r.lastDate ? fmtDate(r.lastDate) : "—"}</td>
                        <td className={`${td} text-right`} onClick={(e) => e.stopPropagation()}>
                          {own && can.update && <button type="button" className={linkButton} onClick={() => setPerson(r)}>Edit</button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
          {isCustomer && severalBooks && <p className="mt-3 text-xs text-gray-500">Everything here is this branch&apos;s: the balance is what the customer owes this branch, the same as on the customer page with this branch open.</p>}
          {type === "COMPANY" && <p className="mt-3 text-xs text-gray-500">Companies come from Aluminium Setup. Add what you owe a company with &quot;Bill / amount owed&quot; in its ledger, then each payment reduces it.</p>}
        </>
      )}
      <PersonModal type={type} person={person} onClose={() => setPerson(null)} onSaved={(m) => { toast.show(m); void load(); }} />
      {toast.node}
    </RoznamchaGate>
  );
}
