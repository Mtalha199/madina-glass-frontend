"use client";
import React, { useEffect, useMemo, useState } from "react";
import { Modal } from "../ui/modal";
import { Loader } from "lucide-react";
import { invoicesApi } from "@/lib/api/invoice";
import {
  DocBlock, DocSectionTitle, DocTotals, DocumentFooter, DocumentHeader, DocumentModal, DocumentSheet,
  docMoney, docNum, docTable, docTd, docTh, type DocCopy,
} from "../documents/DocumentKit";
import { downloadSheetPdf, printSheet } from "../documents/documentExport";

/**
 * Glass invoice, three copies:
 *  - Quotation:        every piece with size, sqft, rate and amount.
 *  - Customer Invoice: sizes and quantities, and the total amount only.
 *  - Labour Copy:      sizes and quantities for cutting/fitting, no amounts.
 */
type Copy = "QUOTATION" | "CUSTOMER" | "LABOUR";
const COPIES: Record<Copy, DocCopy> = {
  QUOTATION: { id: "QUOTATION", label: "Quotation", hint: "Sizes with sqft, rates and the full price" },
  CUSTOMER: { id: "CUSTOMER", label: "Customer Invoice", hint: "Sizes, total and any amount due" },
  LABOUR: { id: "LABOUR", label: "Labour Copy", hint: "Sizes and quantities, no amounts" },
};
const SHEET_ID = "glass-invoice-sheet";

export default function ViewInvoiceModal({
  isOpen,
  onClose,
  invoiceId,
  printRequest,
  onPrintRequestHandled,
  downloadRequest,
  onDownloadRequestHandled,
}: any) {
  const normalizeCopy = (mode: string | null | undefined): Copy => {
    const value = String(mode || "").toUpperCase();
    if (value === "LABOR" || value === "LABOUR") return "LABOUR";
    if (value === "QUOTATION") return "QUOTATION";
    return "CUSTOMER";
  };

  const [invoice, setInvoice] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [ledgerRows, setLedgerRows] = useState<any[]>([]);
  const [ledgerCustomer, setLedgerCustomer] = useState<any>(null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [showLedger, setShowLedger] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    method: "CASH",
    invoiceId: "__CURRENT__",
    reference: "",
    notes: "",
  });
  const [copy, setCopy] = useState<Copy>("CUSTOMER");
  const [handledPrintRequestKey, setHandledPrintRequestKey] = useState<number | null>(null);
  const [handledDownloadRequestKey, setHandledDownloadRequestKey] = useState<number | null>(null);

  const loadInvoice = async () => {
    if (!invoiceId) return;
    const res = await invoicesApi.getInvoiceById(invoiceId);
    setInvoice(res.data || res);
  };

  useEffect(() => {
    if (isOpen && invoiceId) {
      setLoading(true);
      loadInvoice().finally(() => setLoading(false));
    }
  }, [isOpen, invoiceId]);

  // Open on the copy the list asked for (Print / Download from the menu).
  useEffect(() => {
    if (!isOpen) return;
    setCopy(normalizeCopy(printRequest?.mode || downloadRequest?.mode));
  }, [isOpen, invoiceId, printRequest?.key, downloadRequest?.key]);

  useEffect(() => {
    if (!isOpen) return;

    const customerId = Number(invoice?.customerId || invoice?.customer?.id || 0);
    if (!customerId) {
      setLedgerRows([]);
      setLedgerCustomer(null);
      setLedgerError(null);
      return;
    }

    setLedgerLoading(true);
    setLedgerError(null);

    invoicesApi
      .getCustomerLedger(customerId)
      .then((res) => {
        const payload = res?.data || res;
        setLedgerCustomer(payload?.customer || null);
        setLedgerRows(payload?.rows || []);
      })
      .catch(() => {
        setLedgerRows([]);
        setLedgerCustomer(null);
        setLedgerError("Unable to load customer ledger history.");
      })
      .finally(() => setLedgerLoading(false));
  }, [isOpen, invoice?.customerId, invoice?.customer?.id]);

  const defaultPaymentTarget = invoice?.customerType === "CUSTOMER" ? "__OVERALL__" : "__CURRENT__";

  useEffect(() => {
    if (!isOpen) return;
    setPaymentForm((p) => ({ ...p, invoiceId: defaultPaymentTarget }));
  }, [isOpen, defaultPaymentTarget]);

  const getItemGroupKey = (item: any) => {
    const thicknessRaw = String(item?.glassThickness || "").trim();
    const thickness = thicknessRaw ? `${thicknessRaw}mm` : "";
    const shade = String(item?.glassShade || item?.glassType || "").trim();
    const name = String(item?.itemName || "").trim();
    // Polished pieces are listed apart, so the cutters see them and the bill shows them.
    const polish = item?.polish ? " · POLISH" : "";
    if (thickness && shade) return `${thickness} ${shade}${polish}`;
    if (thickness) return `${thickness}${polish}`;
    if (shade) return `${shade}${polish}`;
    return `${name || "Glass"}${polish}`;
  };

  // Pieces grouped by glass (e.g. "5mm Clear"), in the order they were entered.
  const groups = useMemo(() => {
    const map = new Map<string, { items: any[]; qty: number; sqft: number; value: number }>();
    (invoice?.items || []).forEach((item: any, index: number) => {
      const key = getItemGroupKey(item);
      if (!map.has(key)) map.set(key, { items: [], qty: 0, sqft: 0, value: 0 });
      const group = map.get(key)!;
      group.items.push({ ...item, __no: item.SerialNum || index + 1 });
      group.qty += Number(item?.qtyPcs || 0);
      group.sqft += Number(item?.totalSqft || 0);
      group.value += Number(item?.value || 0);
    });
    return Array.from(map.entries()).map(([key, value]) => ({ key, ...value, sqft: Number(value.sqft.toFixed(2)) }));
  }, [invoice?.items]);

  const totals = useMemo(() => {
    const items = invoice?.items || [];
    return {
      qty: items.reduce((acc: number, item: any) => acc + Number(item.qtyPcs || 0), 0),
      sqft: Number(items.reduce((acc: number, item: any) => acc + Number(item.totalSqft || 0), 0).toFixed(2)),
    };
  }, [invoice?.items]);

  const subTotal = useMemo(() => (invoice?.items || []).reduce((acc: number, item: any) => acc + Number(item.value || 0), 0), [invoice]);
  const discountPercent = useMemo(() => {
    if (invoice?.discountPercent !== undefined && invoice?.discountPercent !== null) return Number(invoice.discountPercent) || 0;
    if (!subTotal) return 0;
    return Number((((Number(invoice?.discount || 0) / subTotal) * 100) || 0).toFixed(2));
  }, [invoice, subTotal]);

  const billValue = Number(invoice?.billValue || 0);
  const paidAmount = Number(invoice?.paidAmount || 0);
  const net = Number((billValue - paidAmount).toFixed(2)); // +ve: customer owes, -ve: customer in plus
  const number = invoice?.invoiceNumber || `INV-${invoice?.id || ""}`;

  // What the customer owed before this bill (previous balance from the old
  // record and earlier bills, less payments), for "Total due" on the print.
  const carry = useMemo(() => {
    const id = Number(invoice?.id || 0);
    const index = ledgerRows.findIndex((r: any) => r.type === "INVOICE" && Number(r.invoiceId) === id);
    if (!id || index < 0) return null;
    const previous = index > 0 ? Number(ledgerRows[index - 1].runningBalance || 0) : 0;
    if (Math.abs(previous) < 0.005) return null;
    const received = ledgerRows
      .filter((r: any) => Number(r.invoiceId) === id && (r.type === "PAYMENT" || r.type === "INVOICE_PAYMENT"))
      .reduce((sum: number, r: any) => sum + Number(r.credit || 0), 0);
    const due = Number((previous + billValue - received).toFixed(2));
    return { previous, received, due };
  }, [ledgerRows, invoice?.id, billValue]);
  const carryRows = carry
    ? [
        carry.previous > 0
          ? { label: "Previous balance", value: docMoney(carry.previous) }
          : { label: "Previous advance", value: `− ${docMoney(-carry.previous)}` },
        ...(carry.received > 0 ? [{ label: "Received on this bill", value: `− ${docMoney(carry.received)}` }] : []),
        carry.due >= 0 ? { label: "Total Due", value: docMoney(carry.due), strong: true } : { label: "Advance left", value: docMoney(-carry.due), strong: true },
      ]
    : [];
  const fileName = (c: string) => `${number}-${c === "QUOTATION" ? "Quotation" : c === "CUSTOMER" ? "Invoice" : "Labour"}`;

  // Print / download requests from the invoice list: wait for the sheet.
  const runOnSheet = (action: (node: HTMLElement) => void | Promise<void>) => {
    setTimeout(async () => {
      const node = document.getElementById(SHEET_ID);
      if (node) await action(node);
    }, 200);
  };

  useEffect(() => {
    if (!isOpen || !invoice || !printRequest?.key) return;
    if (handledPrintRequestKey === printRequest.key) return;
    setHandledPrintRequestKey(printRequest.key);
    runOnSheet((node) => printSheet(node));
    onPrintRequestHandled?.();
  }, [isOpen, invoice, printRequest, handledPrintRequestKey, onPrintRequestHandled]);

  useEffect(() => {
    if (!isOpen || !invoice || !downloadRequest?.key) return;
    if (handledDownloadRequestKey === downloadRequest.key) return;
    setHandledDownloadRequestKey(downloadRequest.key);
    const requested = normalizeCopy(downloadRequest.mode);
    runOnSheet((node) => downloadSheetPdf(node, fileName(requested)));
    onDownloadRequestHandled?.();
  }, [isOpen, invoice, downloadRequest, handledDownloadRequestKey, onDownloadRequestHandled]);

  const handleAddPayment = async () => {
    const customerId = Number(invoice?.customerId || invoice?.customer?.id || 0);
    const amount = Number(paymentForm.amount || 0);
    if (!customerId || amount <= 0) return;
    const currentInvoiceId = Number(invoice?.id || invoiceId || 0);
    let selectedInvoiceId: number | undefined;
    if (paymentForm.invoiceId === "__OVERALL__") {
      selectedInvoiceId = undefined;
    } else if (paymentForm.invoiceId === "__CURRENT__" || paymentForm.invoiceId === "") {
      selectedInvoiceId = currentInvoiceId || undefined;
    } else {
      selectedInvoiceId = Number(paymentForm.invoiceId) || undefined;
    }

    try {
      setSavingPayment(true);
      await invoicesApi.addCustomerPayment(customerId, {
        amount,
        method: paymentForm.method as "CASH" | "CHEQUE" | "BANK" | "OTHER",
        invoiceId: selectedInvoiceId || undefined,
        reference: paymentForm.reference || undefined,
        notes: paymentForm.notes || undefined,
      });

      setPaymentForm({
        amount: "",
        method: "CASH",
        invoiceId: defaultPaymentTarget,
        reference: "",
        notes: "",
      });

      const res = await invoicesApi.getCustomerLedger(customerId);
      const payload = res?.data || res;
      setLedgerCustomer(payload?.customer || null);
      setLedgerRows(payload?.rows || []);
      await loadInvoice();
    } finally {
      setSavingPayment(false);
    }
  };

  if (loading) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} className="max-w-[960px]">
        <div className="p-8 flex items-center justify-center min-h-[220px]"><Loader className="animate-spin" /></div>
      </Modal>
    );
  }

  if (!invoice) return null;

  const customer = invoice.customer || {};
  const team = [["Cutter", invoice.cutterName], ["Fitter", invoice.fitterName], ["Driver", invoice.driverName]].filter(([, name]) => name) as string[][];
  const priced = copy === "QUOTATION";
  const columns = priced ? 8 : 4;
  const inch = (value: any) => `${value}"`;

  return (
    <DocumentModal
      isOpen={isOpen}
      onClose={onClose}
      title="Glass Invoice"
      subtitle={`${customer.name || "Customer"} · ${number}`}
      copies={[COPIES.QUOTATION, COPIES.CUSTOMER, COPIES.LABOUR]}
      copy={copy}
      onCopyChange={(c) => setCopy(c as Copy)}
      fileName={fileName}
      sheetId={SHEET_ID}
      sidePanel={
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Bill", docMoney(billValue)],
              ["Paid", docMoney(paidAmount)],
              [net > 0 ? "Balance due" : net < 0 ? "Customer in plus" : "Balance", docMoney(Math.abs(net))],
              ["Pieces · Sqft", `${totals.qty.toLocaleString()} · ${totals.sqft.toLocaleString()}`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-gray-50 px-4 py-3 dark:bg-white/5">
                <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
                <p className="mt-0.5 font-semibold text-gray-900 dark:text-white">{value}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-gray-400">Staff only. Payments and the ledger are never printed.</p>
            {(invoice.customerId || customer.id) && (
              <button type="button" onClick={() => setShowLedger((v) => !v)} className="text-sm font-medium text-brand-500 hover:text-brand-600">
                {showLedger ? "Hide payments & ledger" : "Payments & ledger"}
              </button>
            )}
          </div>
          {showLedger && (
            <div className="rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
              <div className="px-4 py-3 bg-gray-50 dark:bg-gray-800 flex items-center justify-between">
                <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Customer Ledger (Debit/Credit)</h4>
                {ledgerLoading && <span className="text-xs text-gray-500">Loading...</span>}
              </div>

              {ledgerError && <p className="p-4 text-sm text-red-600">{ledgerError}</p>}

              {!ledgerError && !ledgerLoading && ledgerRows?.length === 0 && (
                <p className="p-4 text-sm text-gray-500">No customer history found.</p>
              )}

              {!ledgerError && !ledgerLoading && ledgerRows?.length > 0 && (
                <div className="space-y-3 p-3 border-b border-gray-100 dark:border-gray-800">
                  <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                    <input
                      type="number"
                      placeholder="Amount"
                      className="border rounded px-2 py-2 text-sm"
                      value={paymentForm.amount}
                      onChange={(e) => setPaymentForm((p) => ({ ...p, amount: e.target.value }))}
                    />
                    <select
                      className="border rounded px-2 py-2 text-sm bg-transparent"
                      value={paymentForm.method}
                      onChange={(e) => setPaymentForm((p) => ({ ...p, method: e.target.value }))}
                    >
                      <option value="CASH">Cash</option>
                      <option value="CHEQUE">Cheque</option>
                      <option value="BANK">Bank</option>
                      <option value="OTHER">Other</option>
                    </select>
                    <select
                      className="border rounded px-2 py-2 text-sm bg-transparent"
                      value={paymentForm.invoiceId}
                      onChange={(e) => setPaymentForm((p) => ({ ...p, invoiceId: e.target.value }))}
                    >
                      <option value="__CURRENT__">Against This Invoice ({invoice?.invoiceNumber || `INV-${invoice?.id || ""}`})</option>
                      <option value="__OVERALL__">Overall Customer Payment (No Invoice Link)</option>
                      {ledgerRows
                        .filter((r: any) => r.type === "INVOICE")
                        .map((r: any) => (
                          <option key={r.invoiceId} value={String(r.invoiceId)}>
                            Against: {r.ref}
                          </option>
                        ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Reference"
                      className="border rounded px-2 py-2 text-sm"
                      value={paymentForm.reference}
                      onChange={(e) => setPaymentForm((p) => ({ ...p, reference: e.target.value }))}
                    />
                    <button
                      type="button"
                      onClick={handleAddPayment}
                      disabled={savingPayment}
                      className="rounded bg-brand-500 text-white px-3 py-2 text-sm font-medium disabled:opacity-60"
                    >
                      {savingPayment ? "Saving..." : "Add Payment"}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-500">
                      {net > 0 ? `Remaining: Rs. ${net.toLocaleString()}` : net < 0 ? `Customer Plus: Rs. ${Math.abs(net).toLocaleString()}` : "Invoice Settled"}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentForm((p) => ({
                          ...p,
                          amount: net > 0 ? String(net) : "",
                          invoiceId: "__CURRENT__",
                        }))
                      }
                      disabled={net <= 0}
                      className="rounded border border-brand-200 text-brand-600 px-3 py-1.5 font-medium hover:bg-brand-50 disabled:opacity-50"
                    >
                      Quick Pay Remaining
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Notes (optional)"
                    className="w-full border rounded px-2 py-2 text-sm"
                    value={paymentForm.notes}
                    onChange={(e) => setPaymentForm((p) => ({ ...p, notes: e.target.value }))}
                  />
                  {ledgerCustomer && (
                    <p className="text-xs text-gray-500">
                      Ledger for: {ledgerCustomer.name} ({ledgerCustomer.phone})
                    </p>
                  )}
                </div>
              )}

              {!ledgerError && !ledgerLoading && ledgerRows?.length > 0 && (
                <div className="max-h-60 overflow-auto">
                  <table className="w-full text-sm text-gray-900 dark:text-white">
                    <thead className="sticky top-0 bg-white dark:bg-gray-900 z-10">
                      <tr className="text-xs uppercase text-gray-700 dark:text-gray-200 border-b border-gray-100 dark:border-gray-800">
                        <th className="px-3 py-2 text-left">Date</th>
                        <th className="px-3 py-2 text-left">Type</th>
                        <th className="px-3 py-2 text-left">Ref</th>
                        <th className="px-3 py-2 text-left">Method</th>
                        <th className="px-3 py-2 text-left">Received By</th>
                        <th className="px-3 py-2 text-right">Debit</th>
                        <th className="px-3 py-2 text-right">Credit</th>
                        <th className="px-3 py-2 text-right">Running Balance</th>
                        <th className="px-3 py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ledgerRows.map((row: any, idx: number) => (
                        <tr key={`${row.type || "ROW"}-${row.invoiceId || row.paymentId || row.ref || idx}-${idx}`} className="border-b border-gray-100 dark:border-gray-800">
                          <td className="px-3 py-2">{new Date(row.date || row.createdAt).toLocaleDateString()}</td>
                          <td className="px-3 py-2 text-xs">{row.type?.replace("_", " ") || "—"}</td>
                          <td className="px-3 py-2 font-medium">{row.ref || "—"}</td>
                          <td className="px-3 py-2 text-xs">{row.method || "—"}</td>
                          <td className="px-3 py-2 text-xs">{row.receivedByName || "—"}</td>
                          <td className="px-3 py-2 text-right text-red-600">Rs. {Number(row.debit || 0).toLocaleString()}</td>
                          <td className="px-3 py-2 text-right text-green-600">Rs. {Number(row.credit || 0).toLocaleString()}</td>
                          <td className="px-3 py-2 text-right font-semibold">Rs. {Math.abs(Number(row.runningBalance || 0)).toLocaleString()}</td>
                          <td className={`px-3 py-2 text-right text-xs font-semibold ${Number(row.runningBalance || 0) > 0 ? "text-red-600" : Number(row.runningBalance || 0) < 0 ? "text-green-600" : "text-gray-500"}`}>
                            {Number(row.runningBalance || 0) > 0 ? "Due" : Number(row.runningBalance || 0) < 0 ? "Plus" : "Settled"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      }
    >
      <DocumentSheet id={SHEET_ID}>
        <DocumentHeader title={copy === "QUOTATION" ? "Quotation" : copy === "CUSTOMER" ? "Invoice" : "Labour Copy"} number={number} date={invoice.date || invoice.createdAt} />

        <div data-pdf-block className="mt-6 grid grid-cols-2 gap-8">
          <DocBlock label={copy === "LABOUR" ? "Job for" : "Bill to"}>
            <p className="text-[15px] font-bold text-gray-900">{customer.name || "—"}</p>
            {copy !== "LABOUR" && customer.phone && <p>{customer.phone}</p>}
            {invoice.address && <p>{invoice.address}</p>}
          </DocBlock>
          {copy === "LABOUR" ? (
            <DocBlock label="Team" align="right">
              {team.length ? team.map(([label, name]) => <p key={label}><span className="text-gray-400">{label}:</span> <span className="font-semibold text-gray-900">{name}</span></p>) : <p>—</p>}
            </DocBlock>
          ) : (
            <DocBlock label="Order" align="right">
              <p className="font-semibold text-gray-900">{totals.qty.toLocaleString()} piece{totals.qty === 1 ? "" : "s"}</p>
              {priced && <p>{totals.sqft.toLocaleString()} sqft</p>}
            </DocBlock>
          )}
        </div>

        {copy === "LABOUR" ? (
          <>
            <DocSectionTitle note="Width × Height in inches">Cutting sizes</DocSectionTitle>
            <div className="grid grid-cols-2 items-start gap-4">
              {groups.map((group) => (
                <div key={group.key} data-pdf-block className="overflow-hidden rounded-md border-2 border-gray-800">
                  <div className="border-b-2 border-gray-800 bg-gray-100 px-3 py-1.5 text-[12px] font-bold uppercase tracking-wider text-gray-900">{group.key}</div>
                  <table className="w-full border-collapse text-[14px]">
                    <thead>
                      <tr className="text-[10.5px] uppercase text-gray-600">
                        <th className="border-b border-gray-300 px-2 py-1 text-left">#</th>
                        <th className="border-b border-gray-300 px-2 py-1 text-right">W</th>
                        <th className="border-b border-gray-300 px-1 py-1 text-center"> </th>
                        <th className="border-b border-gray-300 px-2 py-1 text-left">H</th>
                        <th className="border-b border-gray-300 px-2 py-1 text-right">Qty</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.items.map((item: any, i: number) => (
                        <tr key={i}>
                          <td className="border-b border-gray-200 px-2 py-1 text-[12px] text-gray-500">{item.__no}</td>
                          <td className="border-b border-gray-200 px-2 py-1 text-right font-bold tabular-nums text-gray-900">{item.width}</td>
                          <td className="border-b border-gray-200 px-1 py-1 text-center text-gray-400">×</td>
                          <td className="border-b border-gray-200 px-2 py-1 font-bold tabular-nums text-gray-900">{item.height}</td>
                          <td className="border-b border-gray-200 px-2 py-1 text-right font-black tabular-nums text-gray-900">{Number(item.qtyPcs || 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="flex justify-between bg-gray-50 px-3 py-1.5 text-[12px] font-bold text-gray-900"><span>Total</span><span>{group.qty.toLocaleString()} pcs</span></div>
                </div>
              ))}
            </div>
            <p data-pdf-block className="mt-4 text-right text-[13px] font-bold text-gray-900">Total pieces: {totals.qty.toLocaleString()}</p>
          </>
        ) : (
          <>
            <DocSectionTitle note="Sizes in inches">{priced ? "Glass & rates" : "Glass sizes"}</DocSectionTitle>
            <table className={docTable}>
              <thead>
                <tr>
                  <th className={`${docTh} w-12`}>#</th>
                  <th className={`${docTh} ${docNum}`}>Width</th>
                  <th className={`${docTh} ${docNum}`}>Height</th>
                  {priced && <th className={`${docTh} ${docNum}`}>Std size</th>}
                  <th className={`${docTh} ${docNum}`}>Qty</th>
                  {priced && <th className={`${docTh} ${docNum}`}>Sqft</th>}
                  {priced && <th className={`${docTh} ${docNum}`}>Rate</th>}
                  {priced && <th className={`${docTh} ${docNum}`}>Amount</th>}
                </tr>
              </thead>
              <tbody>
                {groups.map((group) => (
                  <React.Fragment key={group.key}>
                    <tr>
                      <td colSpan={columns} className="border-b border-gray-200 bg-gray-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-700">{group.key}</td>
                    </tr>
                    {group.items.map((item: any, i: number) => (
                      <tr key={i}>
                        <td className={`${docTd} text-gray-400`}>{item.__no}</td>
                        <td className={`${docTd} ${docNum} font-medium text-gray-900`}>{inch(item.width)}</td>
                        <td className={`${docTd} ${docNum} font-medium text-gray-900`}>{inch(item.height)}</td>
                        {priced && <td className={`${docTd} ${docNum} text-gray-500`}>{item.standardSize || (item.SWidth && item.SHeight ? `${item.SWidth} × ${item.SHeight}` : "—")}</td>}
                        <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{Number(item.qtyPcs || 0)}</td>
                        {priced && <td className={`${docTd} ${docNum}`}>{Number(item.totalSqft || 0).toLocaleString()}</td>}
                        {priced && (
                          <td className={`${docTd} ${docNum}`}>
                            {docMoney(item.rate)}
                            {item.polish && Number(item.polishRate) > 0 && <div className="text-[10.5px] text-gray-500">+ polish {docMoney(item.polishRate)}</div>}
                          </td>
                        )}
                        {priced && <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{docMoney(item.value)}</td>}
                      </tr>
                    ))}
                    {groups.length > 1 && (
                      <tr>
                        <td colSpan={priced ? 4 : 3} className="border-b-2 border-gray-200 px-3 py-1.5 text-right text-[11px] font-semibold uppercase tracking-wider text-gray-500">{group.key} total</td>
                        <td className={`border-b-2 border-gray-200 px-3 py-1.5 ${docNum} font-bold text-gray-900`}>{group.qty.toLocaleString()}</td>
                        {priced && <td className={`border-b-2 border-gray-200 px-3 py-1.5 ${docNum} font-bold text-gray-900`}>{group.sqft.toLocaleString()}</td>}
                        {priced && <td className="border-b-2 border-gray-200" />}
                        {priced && <td className={`border-b-2 border-gray-200 px-3 py-1.5 ${docNum} font-bold text-gray-900`}>{docMoney(group.value)}</td>}
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>

            <DocTotals rows={priced ? [
              { label: `Total pieces · sqft`, value: `${totals.qty.toLocaleString()} · ${totals.sqft.toLocaleString()}` },
              { label: "Subtotal", value: docMoney(subTotal) },
              ...(Number(invoice.discount) > 0 ? [{ label: `Discount (${discountPercent.toFixed(2)}%)`, value: `− ${docMoney(invoice.discount)}` }] : []),
              ...(Number(invoice.carriage) > 0 ? [{ label: "Carriage", value: docMoney(invoice.carriage) }] : []),
              { label: carry ? "This bill" : "Total Amount", value: docMoney(billValue), strong: !carry },
              ...carryRows,
            ] : [
              { label: "Total pieces", value: totals.qty.toLocaleString() },
              { label: carry ? "This bill" : "Total Amount", value: docMoney(billValue), strong: !carry },
              ...carryRows,
            ]} />
          </>
        )}

        <DocumentFooter
          signatures={copy === "LABOUR" ? ["Cut by", "Checked by"] : ["Customer Signature", "For Madina Glass"]}
          notes={copy !== "LABOUR" && invoice.remarks ? <span className="whitespace-pre-line">{invoice.remarks}</span> : undefined}
        />
      </DocumentSheet>
    </DocumentModal>
  );
}
