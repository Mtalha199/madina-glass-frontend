"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Modal } from "@/components/ui/modal";
import { roznamchaApi, errorText, type BookDetail, type BookUser } from "@/lib/api/roznamcha";
import { branchApi, type OldRecordsCounts, type OldRecordsStatus } from "@/lib/api/branch";
import { useRoznamchaBook } from "./BookContext";
import {
  Card,
  Empty,
  ErrorBox,
  Field,
  Notice,
  PageTitle,
  RoznamchaGate,
  fmtDate,
  inputClass,
  linkButton,
  money,
  outlineButton,
  primaryButton,
  selectClass,
  textareaClass,
  todayPk,
  useToast,
} from "./shared";

/** Ticks users on or off. Says plainly when a user's role cannot use the Roznamcha. */
function UserPicker({ users, selected, onChange }: { users: BookUser[]; selected: number[]; onChange: (ids: number[]) => void }) {
  const toggle = (id: number) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  if (!users.length) return <p className="text-sm text-gray-500">No users yet. Add users in Users first.</p>;
  return (
    <div className="max-h-72 divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200 dark:divide-gray-800 dark:border-gray-700">
      {users.map((u) => (
        <label key={u.id} className={`flex cursor-pointer items-start gap-3 px-3.5 py-2.5 hover:bg-gray-50 dark:hover:bg-white/[0.03] ${u.isActive ? "" : "opacity-60"}`}>
          <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-gray-300" checked={selected.includes(u.id)} onChange={() => toggle(u.id)} />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-gray-800 dark:text-white/90">
              {u.name}
              {!u.isActive && <span className="ml-2 text-xs font-normal text-gray-500">(inactive)</span>}
            </span>
            <span className="block text-xs text-gray-500">
              {[u.roleName, u.email].filter(Boolean).join(" · ")}
              {u.canManage ? " · admin: can open every Roznamcha" : ""}
              {!u.canView ? " · no Roznamcha permission: uses this branch's glass and aluminium only" : ""}
            </span>
          </span>
        </label>
      ))}
    </div>
  );
}

function BookFormModal({ editing, open, users, onClose, onSaved }: { editing: BookDetail | null; open: boolean; users: BookUser[]; onClose: () => void; onSaved: (message: string) => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [openingDate, setOpeningDate] = useState(todayPk());
  const [openingCash, setOpeningCash] = useState("");
  const [bankName, setBankName] = useState("");
  const [openingBank, setOpeningBank] = useState("");
  const [memberIds, setMemberIds] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name || "");
    setDescription(editing?.description || "");
    setOpeningDate(todayPk());
    setOpeningCash("");
    setBankName("");
    setOpeningBank("");
    setMemberIds([]);
    setError("");
  }, [open, editing]);

  if (!open) return null;

  const save = async () => {
    if (name.trim().length < 2) return setError("Enter a name for the Roznamcha");
    if (!editing && openingCash.trim() !== "" && !Number.isFinite(Number(openingCash))) return setError("Cash in hand must be a number");
    if (!editing && bankName.trim() && openingBank.trim() !== "" && !Number.isFinite(Number(openingBank))) return setError("Bank balance must be a number");
    setSaving(true);
    setError("");
    try {
      if (editing) {
        await roznamchaApi.updateBook(editing.id, { name: name.trim(), description: description.trim() || null });
        onSaved("Saved");
      } else {
        await roznamchaApi.createBook({
          name: name.trim(),
          description: description.trim() || null,
          openingDate,
          openingCash: Number(openingCash || 0),
          bankName: bankName.trim() || null,
          openingBank: bankName.trim() ? Number(openingBank || 0) : null,
          memberIds,
        });
        onSaved(`${name.trim()} created`);
      }
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={onClose} className="m-3 max-w-[620px]">
      <div className="max-h-[90vh] overflow-y-auto p-5 sm:p-7">
        <h3 className="mb-1 pr-12 text-xl font-semibold text-gray-800 dark:text-white/90">{editing ? `Edit ${editing.name}` : "New Roznamcha"}</h3>
        {!editing && <p className="mb-4 text-sm text-gray-500">It starts empty, with its own cash, bank, expense categories and ledgers.</p>}
        <div className="space-y-4">
          <Field label="Name" required><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Aluminium counter" /></Field>
          <Field label="Description (optional)"><textarea className={textareaClass} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
          {!editing && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Start date" required><input type="date" className={inputClass} value={openingDate} max={todayPk()} onChange={(e) => setOpeningDate(e.target.value)} /></Field>
                <Field label="Cash in hand on that day" hint="Rs. Leave empty for zero.">
                  <input type="number" inputMode="decimal" className={inputClass} value={openingCash} onChange={(e) => setOpeningCash(e.target.value)} placeholder="0" />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Bank account name (optional)" hint="More accounts can be added later in Cash & Bank.">
                  <input className={inputClass} value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="e.g. the bank's name" />
                </Field>
                <Field label="Bank balance on that day" hint="Rs.">
                  <input type="number" inputMode="decimal" className={inputClass} value={openingBank} disabled={!bankName.trim()} onChange={(e) => setOpeningBank(e.target.value)} placeholder="0" />
                </Field>
              </div>
              <Field label="Users who can open it">
                <UserPicker users={users} selected={memberIds} onChange={setMemberIds} />
              </Field>
            </>
          )}
          <ErrorBox>{error}</ErrorBox>
          <div className="flex justify-end gap-3">
            <button type="button" className={outlineButton} onClick={onClose}>Cancel</button>
            <button type="button" className={primaryButton} disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : editing ? "Save" : "Create Roznamcha"}</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function MembersModal({ book, users, onClose, onSaved }: { book: BookDetail | null; users: BookUser[]; onClose: () => void; onSaved: (message: string) => void }) {
  const [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setSelected(book?.members.map((m) => m.id) || []);
    setError("");
  }, [book]);
  if (!book) return null;
  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await roznamchaApi.setBookMembers(book.id, selected);
      onSaved("Users saved");
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal isOpen onClose={onClose} className="m-3 max-w-[560px]">
      <div className="p-5 sm:p-7">
        <h3 className="mb-1 pr-12 text-xl font-semibold text-gray-800 dark:text-white/90">Users of {book.name}</h3>
        <p className="mb-4 text-sm text-gray-500">Only these users can open this Roznamcha and see its money. What each can do (add, edit, cancel) comes from their role.</p>
        <UserPicker users={users} selected={selected} onChange={setSelected} />
        <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>
        <div className="mt-4 flex justify-end gap-3">
          <button type="button" className={outlineButton} onClick={onClose}>Cancel</button>
          <button type="button" className={primaryButton} disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save users"}</button>
        </div>
      </div>
    </Modal>
  );
}

function CloseModal({ book, onClose, onSaved }: { book: BookDetail | null; onClose: () => void; onSaved: (message: string) => void }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => setError(""), [book]);
  if (!book) return null;
  const closing = book.isActive;
  const save = async () => {
    setSaving(true);
    try {
      await roznamchaApi.updateBook(book.id, { isActive: !closing });
      onSaved(closing ? `${book.name} closed` : `${book.name} reopened`);
      onClose();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal isOpen onClose={onClose} className="m-3 max-w-[480px]">
      <div className="p-5 sm:p-7">
        <h3 className="mb-2 pr-12 text-xl font-semibold text-gray-800 dark:text-white/90">{closing ? `Close ${book.name}?` : `Reopen ${book.name}?`}</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          {closing
            ? "Its users will no longer see it, and nothing can be added or changed. Nothing is deleted: admins can still look at it, and you can reopen it at any time."
            : "Its users will see it again and can add transactions."}
        </p>
        <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>
        <div className="mt-4 flex justify-end gap-3">
          <button type="button" className={outlineButton} onClick={onClose}>Cancel</button>
          <button type="button" className={primaryButton} disabled={saving} onClick={() => void save()}>{closing ? "Close Roznamcha" : "Reopen"}</button>
        </div>
      </div>
    </Modal>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-gray-200 px-3 py-2 dark:border-gray-800">
      <p className="text-xs font-medium text-gray-600 dark:text-gray-400">{label}</p>
      <p className="mt-0.5 text-base font-bold text-gray-900 dark:text-white">{value}</p>
    </div>
  );
}

/** What the old-records move covers, in the shop's words. */
function countLines(c: OldRecordsCounts) {
  return [
    [c.glassInvoices, "glass invoice"],
    [c.glassEstimates, "glass estimate"],
    [c.aluminiumInvoices, "aluminium invoice"],
    [c.aluminiumQuotations, "aluminium quotation"],
    [c.stockEntries, "aluminium stock record"],
    [c.customerPayments, "customer payment"],
    [c.customerRefunds, "customer refund"],
  ]
    .filter(([n]) => Number(n) > 0)
    .map(([n, label]) => `${n} ${label}${Number(n) === 1 ? "" : "s"}`);
}

/**
 * Records saved before there were branches are in the main Roznamcha. The
 * admin moves them, once, to the branch they belong to.
 */
function OldRecordsCard({ books, onMoved }: { books: BookDetail[]; onMoved: (message: string) => void }) {
  const [status, setStatus] = useState<OldRecordsStatus | null>(null);
  const [targetId, setTargetId] = useState<number | "">("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    branchApi.oldRecords().then(setStatus).catch((e) => setError(errorText(e, "Could not load the old records")));
  }, []);

  if (!status && !error) return null;
  const main = status?.mainBook;
  const lines = status ? countLines(status.counts) : [];
  const target = books.find((b) => b.id === targetId) || null;
  const choices = books.filter((b) => b.isActive);

  const move = async () => {
    if (!target) return;
    setSaving(true);
    setError("");
    try {
      const result = await branchApi.moveOldRecords(target.id);
      setStatus(result);
      setConfirming(false);
      onMoved(`Old records moved to ${target.name}`);
    } catch (e) {
      setError(errorText(e, "Could not move the old records"));
    } finally {
      setSaving(false);
    }
  };

  if (status?.moved) {
    const done = countLines(status.moved.counts);
    return (
      <div className="mb-4">
        <Notice>
          Old glass and aluminium records were moved to <b>{status.moved.name}</b> on {fmtDate(status.moved.at.slice(0, 10))}
          {done.length ? `: ${done.join(", ")}.` : "."}
        </Notice>
      </div>
    );
  }

  return (
    <Card
      className="mb-4"
      title="Old glass and aluminium records"
      description={`Bills, estimates, quotations and stock saved before there were branches are in ${main?.name || "the main Roznamcha"}. Move them once to the branch they belong to.`}
    >
      <ErrorBox>{error}</ErrorBox>
      {status && (
        <>
          <p className="text-sm text-gray-700 dark:text-gray-300">
            {lines.length ? <>In {main?.name} now: {lines.join(", ")}.</> : <>Nothing to move.</>}
          </p>
          {lines.length > 0 && (
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <Field label="Move them to" className="min-w-64">
                <select className={selectClass} value={targetId} onChange={(e) => setTargetId(e.target.value ? Number(e.target.value) : "")}>
                  <option value="">Choose a branch…</option>
                  {choices.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}{b.isDefault ? " (keep them here)" : ""}</option>
                  ))}
                </select>
              </Field>
              <button type="button" className={primaryButton} disabled={!target} onClick={() => setConfirming(true)}>Move old records</button>
            </div>
          )}
        </>
      )}
      {confirming && target && main && (
        <Modal isOpen onClose={() => setConfirming(false)} className="m-3 max-w-[520px]">
          <div className="p-5 sm:p-7">
            <h3 className="mb-2 pr-12 text-xl font-semibold text-gray-800 dark:text-white/90">Move the old records to {target.name}?</h3>
            {target.id === main.id ? (
              <p className="text-sm text-gray-600 dark:text-gray-400">They stay in {main.name}. Nothing else changes.</p>
            ) : (
              <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                <p>Everything glass and aluminium in {main.name} moves to {target.name}: {lines.join(", ")}.</p>
                <p>
                  The customer payments and refunds move with the bills, so every customer ledger stays complete. Cash payments go to {target.name}&apos;s cash, bank payments to its bank.
                  {" "}<b>{main.name}&apos;s cash and bank totals go down by these amounts, and {target.name}&apos;s go up.</b> Expenses and other entries stay in {main.name}.
                </p>
                <p>This can be done only once.</p>
              </div>
            )}
            <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>
            <div className="mt-4 flex justify-end gap-3">
              <button type="button" className={outlineButton} onClick={() => setConfirming(false)}>Cancel</button>
              <button type="button" className={primaryButton} disabled={saving} onClick={() => void move()}>{saving ? "Moving…" : "Move records"}</button>
            </div>
          </div>
        </Modal>
      )}
    </Card>
  );
}

export default function ManageBooksPage() {
  const router = useRouter();
  const toast = useToast();
  const state = useRoznamchaBook();
  const [books, setBooks] = useState<BookDetail[]>([]);
  const [users, setUsers] = useState<BookUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState<{ open: boolean; editing: BookDetail | null }>({ open: false, editing: null });
  const [membersOf, setMembersOf] = useState<BookDetail | null>(null);
  const [closing, setClosing] = useState<BookDetail | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [list, people] = await Promise.all([roznamchaApi.books(), roznamchaApi.bookUsers()]);
      setBooks(list);
      setUsers(people);
    } catch (e) {
      setError(errorText(e, "Could not load the Roznamchas"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saved = (message: string) => {
    toast.show(message);
    void load();
    // The switcher on the other Roznamcha pages shows the change too.
    void state?.reload();
  };

  const open = (book: BookDetail) => {
    state?.switchTo(book.id);
    router.push("/admin/roznamcha");
  };

  const unassigned = useMemo(() => users.filter((u) => u.isActive && u.canView && !u.canManage && u.bookIds.length === 0), [users]);

  return (
    <RoznamchaGate need="roznamcha.manage">
      <Link href="/admin/roznamcha" className={`${linkButton} mb-3 inline-block`}>← Back to the Roznamcha</Link>
      <PageTitle
        title="Manage Roznamchas"
        subtitle="Each Roznamcha is a branch: it keeps its own cash, bank, expenses, glass and aluminium bills, quotations, stock and customer ledgers. Only the users you add can open it."
        action={<button type="button" className={primaryButton} onClick={() => setForm({ open: true, editing: null })}>+ New Roznamcha</button>}
      />
      <ErrorBox>{error}</ErrorBox>
      {unassigned.length > 0 && (
        <div className="mb-4">
          <Notice tone="warning">
            {unassigned.map((u) => u.name).join(", ")}: allowed to use the Roznamcha but not added to any Roznamcha yet, so {unassigned.length === 1 ? "this user sees" : "they see"} nothing. Add them with &quot;Users&quot; below.
          </Notice>
        </div>
      )}
      {books.length > 0 && <OldRecordsCard books={books} onMoved={saved} />}
      {loading && !books.length && <div className="h-64 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />}
      {!loading && !books.length && !error && <Card><Empty>No Roznamchas yet.</Empty></Card>}
      <div className={`grid gap-4 lg:grid-cols-2 ${loading ? "opacity-60" : ""}`}>
        {books.map((book) => (
          <Card
            key={book.id}
            className={book.isActive ? "" : "opacity-75"}
            title={book.name}
            description={
              <span className="flex flex-wrap items-center gap-2">
                {book.isDefault && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">Main</span>}
                {!book.isActive && <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700 dark:bg-white/10 dark:text-gray-300">Closed</span>}
                {book.description && <span>{book.description}</span>}
              </span>
            }
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Figure label="Cash in hand" value={money(book.totals.cashBalance)} />
              <Figure label="Bank & other" value={money(book.totals.bankBalance)} />
              <Figure label="Received today" value={money(book.totals.todayReceived)} />
              <Figure label="Paid today" value={money(book.totals.todayPaid)} />
            </div>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              {book.totals.transactionCount} transaction{book.totals.transactionCount === 1 ? "" : "s"}
              {book.totals.lastDate ? ` · last on ${fmtDate(book.totals.lastDate)}` : ""}
              {book.totals.accountCount === 0 ? " · no cash account yet" : ""}
              
            </p>
            <div className="mt-4">
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Users</p>
              {book.members.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {book.members.map((m) => (
                    <span key={m.id} className={`rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 dark:bg-white/5 dark:text-gray-300 ${m.isActive ? "" : "line-through opacity-60"}`}>{m.name}</span>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">No users yet: only admins can open it.</p>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-gray-100 pt-3 dark:border-gray-800">
              <button type="button" className={outlineButton} onClick={() => open(book)}>Open</button>
              <button type="button" className={linkButton} onClick={() => setMembersOf(book)}>Users</button>
              <button type="button" className={linkButton} onClick={() => setForm({ open: true, editing: book })}>Edit name</button>
              {!book.isDefault && <button type="button" className={linkButton} onClick={() => setClosing(book)}>{book.isActive ? "Close" : "Reopen"}</button>}
            </div>
          </Card>
        ))}
      </div>

      <BookFormModal open={form.open} editing={form.editing} users={users} onClose={() => setForm({ open: false, editing: null })} onSaved={saved} />
      <MembersModal book={membersOf} users={users} onClose={() => setMembersOf(null)} onSaved={saved} />
      <CloseModal book={closing} onClose={() => setClosing(null)} onSaved={saved} />
      {toast.node}
    </RoznamchaGate>
  );
}
