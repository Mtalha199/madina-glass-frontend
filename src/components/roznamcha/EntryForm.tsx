"use client";

import React, { useEffect, useMemo, useState } from "react";
import { customersApi } from "@/lib/api/customer";
import { aluminiumApi } from "@/lib/api/aluminium";
import {
  roznamchaApi,
  errorText,
  type CashAccount,
  type Category,
  type EntryDetail,
  type EntryInput,
  type EntryKind,
  type Movement,
  type PartySummary,
  type PartyType,
  type PaymentMethod,
} from "@/lib/api/roznamcha";
import {
  ErrorBox,
  Field,
  Notice,
  PARTY_LABEL,
  inputClass,
  linkButton,
  money,
  outlineButton,
  primaryButton,
  selectClass,
  textareaClass,
  todayPk,
} from "./shared";

type Tab = "RECEIPT" | "PAYMENT" | "EXPENSE" | "TRANSFER" | "BILL";
type Option = { id: number; name: string; detail?: string };

const TABS: { key: Tab; label: string; help: string }[] = [
  { key: "RECEIPT", label: "Money Received", help: "Money that came into the shop: from a customer, an aluminium company, a supplier or anyone else." },
  { key: "PAYMENT", label: "Money Paid", help: "Money given to an aluminium company, a supplier, labour, or back to a customer." },
  { key: "EXPENSE", label: "Expense", help: "Shop spending: food and tea, labour, transport, bills, rent and so on." },
  { key: "TRANSFER", label: "Cash ⇄ Bank", help: "Money moved between your own accounts, e.g. cash deposited in the bank. Not income, not an expense." },
  { key: "BILL", label: "Bill (amount owed)", help: "A purchase on credit or an opening balance you owe. No money moves now; it adds to what you owe that party." },
];

const FROM_TYPES: PartyType[] = ["CUSTOMER", "COMPANY", "SUPPLIER", "LABOUR", "OTHER"];
const TO_TYPES: PartyType[] = ["COMPANY", "SUPPLIER", "LABOUR", "CUSTOMER", "OTHER"];
const BILL_TYPES: PartyType[] = ["COMPANY", "SUPPLIER", "LABOUR", "OTHER"];
const METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "CASH", label: "Cash" },
  { value: "BANK", label: "Bank" },
  { value: "ONLINE", label: "Online (JazzCash, Easypaisa…)" },
  { value: "CHEQUE", label: "Cheque" },
];
const methodFor = (account?: CashAccount): PaymentMethod => (!account ? "CASH" : account.kind === "CASH" ? "CASH" : account.kind === "BANK" ? "BANK" : "ONLINE");

interface FormState {
  entryDate: string;
  amount: string;
  partyType: PartyType;
  partyId: number | null;
  partyText: string;
  invoiceId: string;
  accountId: string;
  toAccountId: string;
  method: PaymentMethod;
  methodTouched: boolean;
  categoryId: string;
  title: string;
  reference: string;
  description: string;
  attachmentPath: string | null;
  attachmentName: string;
  reason: string;
}

/** Loads the lists the form needs once. */
function useLookups() {
  const [accounts, setAccounts] = useState<CashAccount[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<Option[]>([]);
  const [companies, setCompanies] = useState<Option[]>([]);
  const [people, setPeople] = useState<Record<"SUPPLIER" | "LABOUR" | "OTHER", Option[]>>({ SUPPLIER: [], LABOUR: [], OTHER: [] });
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [acc, cats, cust, comp, sup, lab, oth] = await Promise.all([
          roznamchaApi.accounts(),
          roznamchaApi.categories(),
          customersApi.getCustomers().catch(() => ({ data: [] })),
          aluminiumApi.getCompanies().catch(() => ({ data: [] })),
          roznamchaApi.parties("SUPPLIER"),
          roznamchaApi.parties("LABOUR"),
          roznamchaApi.parties("OTHER"),
        ]);
        if (!alive) return;
        const list = (r: any) => (Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : []);
        const own = (rows: PartySummary[]) => rows.filter((p) => p.isActive).map((p) => ({ id: p.id, name: p.name, detail: p.phone || undefined }));
        setAccounts(acc);
        setCategories(cats);
        setCustomers(list(cust).map((c: any) => ({ id: c.id, name: c.name, detail: c.phone })));
        setCompanies(list(comp).map((c: any) => ({ id: c.id, name: c.name })));
        setPeople({ SUPPLIER: own(sup), LABOUR: own(lab), OTHER: own(oth) });
      } catch (e) {
        if (alive) setLoadError(errorText(e, "Could not load accounts and lists"));
      } finally {
        if (alive) setLoaded(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return { accounts, categories, customers, companies, people, loaded, loadError };
}

/** A text box with suggestions. Picking a suggestion sets the id; typing a new name clears it. */
function PartyPicker({ options, value, onChange, placeholder, allowNew, id }: { options: Option[]; value: string; onChange: (text: string, id: number | null) => void; placeholder: string; allowNew: boolean; id: string }) {
  const label = (o: Option) => (o.detail ? `${o.name} — ${o.detail}` : o.name);
  return (
    <>
      <input
        className={inputClass}
        list={id}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        onChange={(e) => {
          const text = e.target.value;
          const match = options.find((o) => label(o).toLowerCase() === text.trim().toLowerCase() || o.name.toLowerCase() === text.trim().toLowerCase());
          onChange(text, match ? match.id : null);
        }}
      />
      <datalist id={id}>
        {options.map((o) => <option key={o.id} value={label(o)} />)}
      </datalist>
      {!allowNew && value && <span className="sr-only">Choose from the list</span>}
    </>
  );
}

export interface EntryFormProps {
  /** Start on this tab (new entries). */
  initialKind?: Tab;
  /** Fixed kind and values when editing. */
  editing?: EntryDetail | null;
  /** Hide the tab strip (e.g. the Expenses page always adds expenses). */
  lockKind?: boolean;
  /** Start with this party chosen (e.g. from a party's ledger). */
  preset?: { partyType: PartyType; partyId: number; partyName: string };
  onSaved: (saved: Movement, again: boolean) => void;
  onCancel?: () => void;
}

export default function EntryForm({ initialKind = "RECEIPT", editing, lockKind, preset, onSaved, onCancel }: EntryFormProps) {
  const lookups = useLookups();
  const { accounts, categories, customers, companies, people } = lookups;
  const activeAccounts = accounts.filter((a) => a.isActive || a.id === editing?.accountId || a.id === editing?.toAccountId);
  const defaultCash = activeAccounts.find((a) => a.kind === "CASH" && a.isDefault) || activeAccounts.find((a) => a.kind === "CASH") || activeAccounts[0];
  const labourCategory = categories.find((c) => c.isLabour && c.isActive);

  const [kind, setKind] = useState<Tab>((editing?.kind as Tab) || initialKind);
  const blank = (): FormState => ({
    entryDate: todayPk(),
    amount: "",
    partyType: kind === "PAYMENT" || kind === "BILL" ? "COMPANY" : "CUSTOMER",
    partyId: null,
    partyText: "",
    invoiceId: "",
    accountId: defaultCash ? String(defaultCash.id) : "",
    toAccountId: "",
    method: methodFor(defaultCash),
    methodTouched: false,
    categoryId: "",
    title: "",
    reference: "",
    description: "",
    attachmentPath: null,
    attachmentName: "",
    reason: "",
  });
  const [form, setForm] = useState<FormState>(blank);
  const [invoices, setInvoices] = useState<{ id: number; invoiceNumber: string; balance: number }[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  // Fill the form once the lists are loaded.
  useEffect(() => {
    if (!lookups.loaded) return;
    if (editing) {
      const isLabourExpense = editing.kind === "EXPENSE" && editing.partyType === "LABOUR";
      setForm({
        entryDate: editing.date,
        amount: String(editing.amount),
        partyType: (editing.partyType as PartyType) || "OTHER",
        partyId: editing.partyId,
        partyText: editing.partyName || "",
        invoiceId: editing.invoiceId ? String(editing.invoiceId) : "",
        accountId: editing.accountId ? String(editing.accountId) : "",
        toAccountId: editing.toAccountId ? String(editing.toAccountId) : "",
        method: (editing.method as PaymentMethod) || "CASH",
        methodTouched: true,
        categoryId: editing.categoryId ? String(editing.categoryId) : "",
        title: editing.source === "ENTRY" ? editing.title || "" : "",
        reference: editing.reference || "",
        description: editing.description || "",
        attachmentPath: editing.attachmentPath,
        attachmentName: editing.attachmentPath ? "Saved receipt" : "",
        reason: "",
      });
      if (isLabourExpense) setKind("EXPENSE");
    } else {
      setForm((f) => ({
        ...f,
        accountId: f.accountId || (defaultCash ? String(defaultCash.id) : ""),
        method: f.methodTouched ? f.method : methodFor(defaultCash),
        ...(preset ? { partyType: preset.partyType, partyId: preset.partyId, partyText: preset.partyName } : {}),
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lookups.loaded, editing]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const switchKind = (next: Tab) => {
    setKind(next);
    setError("");
    setForm((f) => ({
      ...f,
      partyType: next === "PAYMENT" || next === "BILL" ? "COMPANY" : next === "RECEIPT" ? "CUSTOMER" : f.partyType,
      partyId: null,
      partyText: "",
      invoiceId: "",
      categoryId: "",
      toAccountId: "",
    }));
  };

  // Open glass invoices of the chosen customer, to pay against one.
  useEffect(() => {
    if (kind !== "RECEIPT" || form.partyType !== "CUSTOMER" || !form.partyId) {
      setInvoices([]);
      return;
    }
    let alive = true;
    customersApi
      .getCustomerById(form.partyId)
      .then((res: any) => {
        if (!alive) return;
        const rows = (res?.data?.invoices || res?.invoices || []) as any[];
        setInvoices(rows.filter((i) => Number(i.balance) > 0 || String(i.id) === form.invoiceId).map((i) => ({ id: i.id, invoiceNumber: i.invoiceNumber, balance: Number(i.balance) })));
      })
      .catch(() => alive && setInvoices([]));
    return () => {
      alive = false;
    };
  }, [kind, form.partyType, form.partyId, form.invoiceId]);

  const account = activeAccounts.find((a) => String(a.id) === form.accountId);
  const category = categories.find((c) => String(c.id) === form.categoryId);
  // "Money Paid → Labour" is saved as a labour expense, so labour pay is all in one place.
  const labourPayment = kind === "PAYMENT" && form.partyType === "LABOUR";
  const needsPerson = (kind === "EXPENSE" && !!category?.isLabour) || labourPayment;
  const isCustomerReceipt = editing?.source === "CUSTOMER_PAYMENT";

  const partyOptions: Option[] =
    form.partyType === "CUSTOMER" ? customers : form.partyType === "COMPANY" ? companies : people[form.partyType as "SUPPLIER" | "LABOUR" | "OTHER"] || [];
  const allowNewName = form.partyType === "SUPPLIER" || form.partyType === "LABOUR" || form.partyType === "OTHER";

  const chooseAccount = (id: string) => {
    const next = activeAccounts.find((a) => String(a.id) === id);
    setForm((f) => ({ ...f, accountId: id, method: f.methodTouched ? f.method : methodFor(next) }));
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError("The file is too big. Use a picture or PDF under 5 MB.");
    setUploading(true);
    setError("");
    try {
      const saved = await roznamchaApi.uploadAttachment(file);
      setForm((f) => ({ ...f, attachmentPath: saved.path, attachmentName: saved.name }));
    } catch (e) {
      setError(errorText(e, "Could not upload the file"));
    } finally {
      setUploading(false);
    }
  };

  const payload = (): EntryInput => {
    const amount = Number(form.amount);
    const base: EntryInput = {
      entryDate: form.entryDate,
      amount,
      reference: form.reference.trim() || null,
      description: form.description.trim() || null,
      attachmentPath: form.attachmentPath,
    };
    if (kind === "TRANSFER") return { ...base, kind, accountId: Number(form.accountId) || null, toAccountId: Number(form.toAccountId) || null };
    const party = { partyType: form.partyType, partyId: form.partyId, partyName: form.partyId ? null : form.partyText.trim() || null };
    if (kind === "BILL") return { ...base, kind, ...party, title: form.title.trim() || null };
    const money = { accountId: Number(form.accountId) || null, method: form.method };
    if (kind === "EXPENSE" || labourPayment) {
      const categoryId = labourPayment ? labourCategory?.id ?? null : Number(form.categoryId) || null;
      const person = needsPerson ? { partyType: "LABOUR" as PartyType, partyId: form.partyType === "LABOUR" ? form.partyId : null, partyName: form.partyType === "LABOUR" && form.partyId ? null : form.partyText.trim() || null } : { partyType: null, partyId: null, partyName: form.partyText.trim() || null };
      return { ...base, ...money, ...person, kind: "EXPENSE", categoryId, title: form.title.trim() || null };
    }
    return { ...base, ...money, kind, ...party, invoiceId: kind === "RECEIPT" && form.partyType === "CUSTOMER" && form.invoiceId ? Number(form.invoiceId) : null };
  };

  const validate = () => {
    const amount = Number(form.amount);
    if (!form.entryDate) return "Choose the date";
    if (form.entryDate > todayPk()) return "The date cannot be in the future";
    if (!(amount > 0)) return "Enter an amount more than zero";
    if (Math.round(amount * 100) !== amount * 100) return "Amount can have at most 2 decimal places";
    if (kind === "TRANSFER") {
      if (!form.accountId || !form.toAccountId) return "Choose both accounts";
      if (form.accountId === form.toAccountId) return "Choose two different accounts";
      return "";
    }
    if (kind !== "BILL" && !form.accountId) return "Choose the cash or bank account";
    if (kind === "EXPENSE" && !form.categoryId) return "Choose the expense category";
    if (labourPayment && !labourCategory) return "There is no labour expense category. Add one in Expense Categories.";
    if (needsPerson && form.partyText.trim().length < 2) return "Enter the labour person's name";
    if ((kind === "RECEIPT" || kind === "PAYMENT" || kind === "BILL") && !labourPayment) {
      if (!allowNewName && !form.partyId) return `Choose the ${PARTY_LABEL[form.partyType].toLowerCase()} from the list`;
      if (allowNewName && !form.partyId && form.partyText.trim().length < 2) return "Enter the name";
    }
    return "";
  };

  const submit = async (again: boolean) => {
    const problem = validate();
    if (problem) return setError(problem);
    setSaving(true);
    setError("");
    try {
      const data = payload();
      const saved = editing
        ? await roznamchaApi.updateEntry(editing.ref, { ...data, kind: undefined, reason: form.reason.trim() || undefined })
        : await roznamchaApi.createEntry(data);
      onSaved(saved, again);
      if (again) {
        // Keep date, account and type; clear the rest for the next entry.
        setForm((f) => ({ ...blank(), entryDate: f.entryDate, accountId: f.accountId, method: f.method, methodTouched: f.methodTouched, partyType: f.partyType, categoryId: kind === "EXPENSE" ? f.categoryId : "" }));
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const tab = TABS.find((t) => t.key === kind)!;
  const amountNumber = Number(form.amount) || 0;
  const selectedInvoice = invoices.find((i) => String(i.id) === form.invoiceId);
  const typeOptions = kind === "RECEIPT" ? FROM_TYPES : kind === "BILL" ? BILL_TYPES : TO_TYPES;

  if (!lookups.loaded) return <div className="h-72 animate-pulse rounded-xl bg-gray-100 dark:bg-white/5" />;
  if (lookups.loadError) return <ErrorBox>{lookups.loadError}</ErrorBox>;
  if (!accounts.length) {
    return (
      <Notice tone="warning">
        First add your cash account with today&apos;s cash in hand, on the <a className="font-medium underline" href="/admin/roznamcha/accounts">Cash &amp; Bank</a> page. Then you can add transactions.
      </Notice>
    );
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(false);
      }}
    >
      {!editing && !lockKind && (
        <div role="tablist" aria-label="Transaction type" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={kind === t.key}
              onClick={() => switchKind(t.key)}
              className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${kind === t.key ? "border-brand-500 bg-brand-500 text-white" : "border-gray-200 bg-white text-gray-700 hover:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      <p className="text-sm text-gray-600 dark:text-gray-400">{editing ? `Editing ${editing.ref}. ` : ""}{tab.help}</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date" required>
          <input type="date" className={inputClass} value={form.entryDate} max={todayPk()} onChange={(e) => set("entryDate", e.target.value)} />
        </Field>
        <Field label="Amount (Rs.)" required hint={amountNumber > 0 ? money(amountNumber) : undefined}>
          <input type="number" inputMode="decimal" min="0" step="0.01" className={inputClass} value={form.amount} onChange={(e) => set("amount", e.target.value)} placeholder="0" />
        </Field>

        {(kind === "RECEIPT" || kind === "PAYMENT" || kind === "BILL") && (
          <Field label={kind === "RECEIPT" ? "Received from" : kind === "PAYMENT" ? "Paid to" : "Bill from"} required>
            <select
              className={selectClass}
              value={form.partyType}
              disabled={isCustomerReceipt}
              onChange={(e) => setForm((f) => ({ ...f, partyType: e.target.value as PartyType, partyId: null, partyText: "", invoiceId: "" }))}
            >
              {typeOptions.map((t) => (
                <option key={t} value={t}>{t === "CUSTOMER" && kind === "PAYMENT" ? "Customer (refund)" : PARTY_LABEL[t]}</option>
              ))}
            </select>
          </Field>
        )}

        {kind === "EXPENSE" && (
          <Field label="Expense category" required hint={<a className={linkButton} href="/admin/roznamcha/categories">Add or change categories</a>}>
            <select className={selectClass} value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
              <option value="">Choose…</option>
              {categories.filter((c) => c.isActive || String(c.id) === form.categoryId).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        )}

        {(kind === "RECEIPT" || kind === "PAYMENT" || kind === "BILL" || kind === "EXPENSE") && (
          <Field
            label={needsPerson ? "Labour person" : kind === "EXPENSE" ? "Paid to (optional)" : `${PARTY_LABEL[form.partyType]} name`}
            required={kind !== "EXPENSE" || needsPerson}
            hint={
              needsPerson || (allowNewName && kind !== "EXPENSE")
                ? form.partyText && !form.partyId ? "New name — it will be added to the list." : "Pick from the list or type a new name."
                : kind === "EXPENSE" ? "e.g. the tea shop or the rickshaw driver" : undefined
            }
          >
            {kind === "EXPENSE" && !needsPerson ? (
              <input className={inputClass} value={form.partyText} onChange={(e) => setForm((f) => ({ ...f, partyText: e.target.value, partyId: null, partyType: "OTHER" }))} placeholder="Name" />
            ) : (
              <PartyPicker
                id={`party-${kind}`}
                options={needsPerson ? people.LABOUR : partyOptions}
                value={form.partyText}
                allowNew={needsPerson || allowNewName}
                placeholder={needsPerson ? "e.g. Ahmed" : form.partyType === "CUSTOMER" ? "Search customer name or phone" : "Search or type a name"}
                onChange={(text, id) => setForm((f) => ({ ...f, partyText: text, partyId: id, partyType: needsPerson ? (kind === "EXPENSE" ? "LABOUR" : f.partyType) : f.partyType }))}
              />
            )}
          </Field>
        )}

        {kind === "RECEIPT" && form.partyType === "CUSTOMER" && form.partyId && (
          <Field
            label="Against glass invoice (optional)"
            hint={selectedInvoice ? `Balance on this invoice: ${money(selectedInvoice.balance)}${amountNumber > selectedInvoice.balance ? " — the amount is more than the balance" : ""}` : "Leave as general payment to reduce the customer's overall balance."}
          >
            <select className={selectClass} value={form.invoiceId} onChange={(e) => set("invoiceId", e.target.value)}>
              <option value="">General payment (customer account)</option>
              {invoices.map((i) => (
                <option key={i.id} value={i.id}>{i.invoiceNumber} — balance {money(i.balance)}</option>
              ))}
            </select>
          </Field>
        )}

        {(kind === "EXPENSE" || kind === "BILL" || labourPayment) && (
          <Field label={kind === "BILL" ? "Bill title" : "Expense title"} hint={kind === "BILL" ? "e.g. Purchase bill 1234, or Opening balance" : "e.g. Lunch for staff, Rickshaw to site"}>
            <input className={inputClass} value={form.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
        )}

        {kind === "TRANSFER" ? (
          <>
            <Field label="From account" required>
              <select className={selectClass} value={form.accountId} onChange={(e) => set("accountId", e.target.value)}>
                <option value="">Choose…</option>
                {activeAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            <Field label="To account" required>
              <select className={selectClass} value={form.toAccountId} onChange={(e) => set("toAccountId", e.target.value)}>
                <option value="">Choose…</option>
                {activeAccounts.filter((a) => String(a.id) !== form.accountId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
          </>
        ) : kind !== "BILL" ? (
          <>
            <Field label={kind === "RECEIPT" ? "Money went into" : "Paid from"} required>
              <select className={selectClass} value={form.accountId} onChange={(e) => chooseAccount(e.target.value)}>
                <option value="">Choose…</option>
                {activeAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.balance !== undefined ? "" : ""}</option>)}
              </select>
            </Field>
            <Field label="Payment method" required>
              <select className={selectClass} value={form.method} onChange={(e) => setForm((f) => ({ ...f, method: e.target.value as PaymentMethod, methodTouched: true }))}>
                {METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </Field>
          </>
        ) : null}

        <Field label="Reference (optional)" hint="Cheque number, bank transaction ID or bill number">
          <input className={inputClass} value={form.reference} onChange={(e) => set("reference", e.target.value)} />
        </Field>

        <Field label="Receipt / bill picture (optional)" hint="Picture (JPG, PNG) or PDF, up to 5 MB">
          {form.attachmentPath ? (
            <div className="flex h-11 items-center justify-between gap-2 rounded-lg border border-gray-300 px-3.5 text-sm dark:border-gray-700">
              <span className="truncate text-gray-700 dark:text-gray-300">📎 {form.attachmentName || "Attached"}</span>
              <button type="button" className={linkButton} onClick={() => setForm((f) => ({ ...f, attachmentPath: null, attachmentName: "" }))}>Remove</button>
            </div>
          ) : (
            <input
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              disabled={uploading}
              onChange={(e) => void upload(e.target.files?.[0])}
              className="block h-11 w-full cursor-pointer rounded-lg border border-gray-300 text-sm text-gray-600 file:mr-3 file:h-full file:border-0 file:bg-gray-100 file:px-3.5 file:text-sm file:font-medium file:text-gray-700 dark:border-gray-700 dark:text-gray-400 dark:file:bg-gray-800 dark:file:text-gray-300"
            />
          )}
        </Field>

        <Field label="Description / remarks (optional)" className="sm:col-span-2">
          <textarea className={textareaClass} rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} />
        </Field>

        {editing && (
          <Field label="Reason for this change" className="sm:col-span-2" hint="Kept in the transaction history.">
            <input className={inputClass} value={form.reason} onChange={(e) => set("reason", e.target.value)} placeholder="e.g. Wrong amount entered" />
          </Field>
        )}
      </div>

      {labourPayment && <Notice>Labour pay is saved as a <b>Labour Expenses</b> entry for this person, so each person&apos;s payment history is in one place.</Notice>}
      {kind === "PAYMENT" && form.partyType === "CUSTOMER" && <Notice>This is money given back to the customer. It is added to what the customer owes in their ledger.</Notice>}
      {account && account.kind !== "CASH" && form.method === "CASH" && kind !== "TRANSFER" && kind !== "BILL" && (
        <Notice tone="warning">The method is Cash but the account is {account.name}. Check that this is right.</Notice>
      )}

      <ErrorBox>{error}</ErrorBox>

      <div className="flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
        {onCancel && <button type="button" className={outlineButton} onClick={onCancel}>Cancel</button>}
        {!editing && (
          <button type="button" className={outlineButton} disabled={saving || uploading} onClick={() => void submit(true)}>
            Save &amp; add another
          </button>
        )}
        <button type="submit" className={primaryButton} disabled={saving || uploading}>
          {saving ? "Saving…" : editing ? "Save changes" : "Save"}
        </button>
      </div>
    </form>
  );
}
