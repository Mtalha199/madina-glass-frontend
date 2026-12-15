"use client";

import React, { useEffect, useMemo, useState } from "react";
import { aluminiumApi, AluminiumInvoice, AluminiumWindowType } from "@/lib/api/aluminium";
import {
  DocBlock, DocSectionTitle, DocTotals, DocumentFooter, DocumentHeader, DocumentModal, DocumentSheet,
  docMoney, docNum, docTable, docTd, docTh, type DocCopy,
} from "@/components/documents/DocumentKit";
import { downloadSheetPdf } from "@/components/documents/documentExport";
import { DRAWINGS, PROFILE_LABELS, WindowDrawing, type DrawingCode } from "./WindowDesignFields";
import type { AluminiumQuotation } from "./QuotationForm";

/**
 * Aluminium documents, three copies from the same job:
 *  - Quotation:        window sizes, materials with rates, and the full price.
 *  - Customer Invoice: window sizes and the total amount only (no materials).
 *  - Labour Copy:      window sizes and the cutting list, no amounts at all.
 */
export type AluminiumCopy = "QUOTATION" | "CUSTOMER" | "LABOUR";

const COPIES: Record<AluminiumCopy, DocCopy> = {
  QUOTATION: { id: "QUOTATION", label: "Quotation", hint: "Sizes, materials with rates and the full price" },
  CUSTOMER: { id: "CUSTOMER", label: "Customer Invoice", hint: "Window sizes and total amount only" },
  LABOUR: { id: "LABOUR", label: "Labour Copy", hint: "Sizes and cutting list, no amounts" },
};
const SHEET_ID = "aluminium-document-sheet";

const inches = (value: number) => `${Number(Number(value || 0).toFixed(2))}"`;
const feet = (value: number) => `${Number(Number(value || 0).toFixed(2))} ft`;
const shortNumber = (value: string) => {
  const match = /^([A-Z]+)-([0-9a-f]{8})-[0-9a-f-]+$/i.exec(value || "");
  return match ? `${match[1]}-${match[2].toUpperCase()}` : value;
};

type Window = { drawing: DrawingCode; width: number; height: number; quantity: number };
type Material = { profile: string; detail: string; feet: number; rate: number; value: number };
type Cut = { profile: string; part: string; length: number; pieces: number };

function buildDoc(quotation: AluminiumQuotation | null | undefined, invoice: AluminiumInvoice | null, windowTypes: AluminiumWindowType[]) {
  const p = quotation?.payload;
  const design = p?.design;
  const windows: Window[] = (design?.drawings || []).filter((d) => d.width > 0 && d.height > 0)
    .map((d) => ({ drawing: d.drawing, width: d.width, height: d.height, quantity: Number(d.quantity || 1) }));
  if (!windows.length && p?.width && p?.height) windows.push({ drawing: "two-pala", width: p.width, height: p.height, quantity: 1 });

  // Quotation lines are one per bar; show one line per profile instead.
  const materialMap = new Map<string, Material>();
  const sourceItems = (p?.items?.length ? p.items : invoice?.items || []) as Array<{ type: string; length?: string; quantity: number; rate: number; value: number; thickness?: string; finish?: string }>;
  for (const item of sourceItems) {
    const detail = [item.thickness, item.finish].filter(Boolean).join(" · ");
    const key = `${item.type}|${detail}|${item.rate}`;
    const row = materialMap.get(key) || { profile: item.type, detail, feet: 0, rate: Number(item.rate || 0), value: 0 };
    row.feet += Number(item.quantity || 0);
    row.value += Number(item.value || Number(item.quantity || 0) * Number(item.rate || 0));
    materialMap.set(key, row);
  }

  // Cutting list: same profile, part and length counted together.
  const cutMap = new Map<string, Cut>();
  for (const bin of p?.cuttingPlan || []) {
    for (const cut of bin.cuts || []) {
      // lengthInches is what the worker cuts (window size + plus/minus).
      const length = Number(cut.lengthInches);
      const part = PROFILE_LABELS[cut.role as keyof typeof PROFILE_LABELS] || cut.role;
      const key = `${bin.profileName}|${part}|${length}`;
      const row = cutMap.get(key) || { profile: bin.profileName, part, length, pieces: 0 };
      row.pieces += 1;
      cutMap.set(key, row);
    }
  }
  const barsByProfile = new Map<string, number>();
  for (const bin of p?.cuttingPlan || []) barsByProfile.set(bin.profileName, (barsByProfile.get(bin.profileName) || 0) + 1);

  const subtotal = Number(p?.subtotal ?? [...materialMap.values()].reduce((sum, m) => sum + m.value, 0));
  const discount = Number(invoice?.discount ?? p?.discount ?? 0);
  const carriage = Number(invoice?.carriage ?? p?.carriage ?? 0);
  const total = Number(invoice?.billValue ?? p?.billValue ?? subtotal - discount + carriage);
  const glass = [design?.glassColor, design?.glassGauge].filter(Boolean).join(" ");
  const glass2 = [design?.glass2Color, design?.glass2Gauge].filter(Boolean).join(" ");

  return {
    customer: { name: invoice?.customerName || p?.customerName || "—", phone: invoice?.customerPhone || p?.customerPhone || "", address: invoice?.customerAddress || p?.customerAddress || "" },
    windowType: windowTypes.find((t) => t.id === p?.windowTypeId)?.name || "",
    windows,
    totalWindows: windows.reduce((sum, w) => sum + w.quantity, 0),
    spec: [
      ["Aluminium", [design?.aluminiumColor, design?.aluminiumGauge].filter(Boolean).join(" · ")],
      ["Glass", [glass, glass2].filter(Boolean).join(" + ")],
      ["Jali", design ? (design.withJali ? "Yes" : "No") : ""],
    ].filter(([, value]) => value) as Array<[string, string]>,
    materials: [...materialMap.values()].sort((a, b) => a.profile.localeCompare(b.profile)),
    cuts: [...cutMap.values()].sort((a, b) => a.profile.localeCompare(b.profile) || a.part.localeCompare(b.part) || b.length - a.length),
    bars: [...barsByProfile.entries()],
    subtotal, discount, carriage, total,
    hasDesign: Boolean(design),
  };
}

function WindowsTable({ windows }: { windows: Window[] }) {
  return (
    <table className={docTable}>
      <thead><tr><th className={`${docTh} w-10`}>#</th><th className={docTh}>Window</th><th className={`${docTh} ${docNum}`}>Width</th><th className={`${docTh} ${docNum}`}>Height</th><th className={`${docTh} ${docNum}`}>Qty</th></tr></thead>
      <tbody>
        {windows.map((w, i) => (
          <tr key={i}>
            <td className={`${docTd} text-gray-400`}>{i + 1}</td>
            <td className={docTd}><span className="inline-flex items-center gap-3"><WindowDrawing drawing={w.drawing} size="sm" /><span className="font-medium text-gray-900">{DRAWINGS[w.drawing] || "Window"}</span></span></td>
            <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{inches(w.width)}</td>
            <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{inches(w.height)}</td>
            <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{w.quantity}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function AluminiumDocumentModal({ isOpen, onClose, quotation, invoiceId, initialCopy = "QUOTATION", windowTypes, downloadRequest, onDownloadHandled }: {
  isOpen: boolean;
  onClose: () => void;
  /** The saved quotation (draft or confirmed). Older bills may have none. */
  quotation?: AluminiumQuotation | null;
  /** The bill, for confirmed quotations. */
  invoiceId?: number | null;
  initialCopy?: AluminiumCopy;
  windowTypes: AluminiumWindowType[];
  /** Download this copy as soon as the document is ready. */
  downloadRequest?: { key: number; copy: AluminiumCopy } | null;
  onDownloadHandled?: () => void;
}) {
  const [invoice, setInvoice] = useState<AluminiumInvoice | null>(null);
  const [loading, setLoading] = useState(false);
  const [copy, setCopy] = useState<AluminiumCopy>(initialCopy);

  useEffect(() => {
    if (!isOpen) return;
    setCopy(downloadRequest?.copy || initialCopy);
    if (!invoiceId) { setInvoice(null); return; }
    setLoading(true);
    aluminiumApi.getInvoiceById(invoiceId)
      .then((res) => setInvoice((res?.data || res) as AluminiumInvoice))
      .catch(() => setInvoice(null))
      .finally(() => setLoading(false));
  }, [isOpen, invoiceId, initialCopy, downloadRequest?.copy]);

  const confirmed = Boolean(invoiceId);
  const copies = confirmed ? [COPIES.QUOTATION, COPIES.CUSTOMER, COPIES.LABOUR] : [COPIES.QUOTATION];
  const doc = useMemo(() => buildDoc(quotation, invoice, windowTypes), [quotation, invoice, windowTypes]);
  const ready = isOpen && !loading && (!invoiceId || invoice);
  const number = copy === "QUOTATION" ? shortNumber(quotation?.quotationNumber || invoice?.invoiceNumber || "") : invoice?.invoiceNumber || shortNumber(quotation?.quotationNumber || "");
  const date = copy === "QUOTATION" ? quotation?.createdAt || invoice?.createdAt : invoice?.createdAt || quotation?.createdAt;
  const fileName = (c: string) => `${number}-${c === "QUOTATION" ? "Quotation" : c === "CUSTOMER" ? "Invoice" : "Labour"}`;

  // Downloads started from the list: wait until the sheet is on screen.
  useEffect(() => {
    if (!ready || !downloadRequest || downloadRequest.copy !== copy) return;
    const timer = setTimeout(async () => {
      const node = document.getElementById(SHEET_ID);
      if (node) await downloadSheetPdf(node, fileName(copy));
      onDownloadHandled?.();
    }, 150);
    return () => clearTimeout(timer);
  }, [ready, downloadRequest?.key, copy]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  const title = copy === "QUOTATION" ? "Quotation" : copy === "CUSTOMER" ? "Invoice" : "Labour Copy";
  const status = invoice ? ({ PAID: "Paid", PARTIAL: "Partly paid", PENDING: "Unpaid", CANCELLED: "Cancelled" } as Record<string, string>)[invoice.status] || invoice.status : "Draft";

  return (
    <DocumentModal
      isOpen={isOpen}
      onClose={onClose}
      title={confirmed ? "Confirmed Quotation" : "Saved Quotation"}
      subtitle={`${doc.customer.name} · ${number}`}
      copies={copies}
      copy={copy}
      onCopyChange={(c) => setCopy(c as AluminiumCopy)}
      fileName={fileName}
      sheetId={SHEET_ID}
      sidePanel={invoice ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Total", docMoney(invoice.billValue)], ["Paid", docMoney(invoice.paidAmount)], ["Balance", docMoney(invoice.balance)], ["Payment", status]].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-gray-50 px-4 py-3 dark:bg-white/5"><p className="text-xs text-gray-500 dark:text-gray-400">{label}</p><p className="mt-0.5 font-semibold text-gray-900 dark:text-white">{value}</p></div>
          ))}
          <p className="col-span-full text-xs text-gray-400">Staff only. Not printed on the customer or labour copy.</p>
        </div>
      ) : undefined}
    >
      {!ready ? (
        <div className="mx-auto h-[600px] max-w-[794px] animate-pulse rounded bg-white" />
      ) : (
        <DocumentSheet id={SHEET_ID}>
          <DocumentHeader title={title} number={number} date={date} />

          <div data-pdf-block className="mt-6 grid grid-cols-2 gap-8">
            <DocBlock label={copy === "LABOUR" ? "Job for" : copy === "QUOTATION" ? "Prepared for" : "Bill to"}>
              <p className="text-[15px] font-bold text-gray-900">{doc.customer.name}</p>
              {copy !== "LABOUR" && doc.customer.phone && <p>{doc.customer.phone}</p>}
              {doc.customer.address && <p>{doc.customer.address}</p>}
            </DocBlock>
            <DocBlock label="Work" align="right">
              <p className="font-semibold text-gray-900">{doc.windowType || "Aluminium windows"}</p>
              <p>{doc.totalWindows} window{doc.totalWindows === 1 ? "" : "s"}</p>
              {copy !== "CUSTOMER" && doc.spec.map(([label, value]) => <p key={label}><span className="text-gray-400">{label}:</span> {value}</p>)}
            </DocBlock>
          </div>

          <DocSectionTitle note="All sizes in inches">Window sizes</DocSectionTitle>
          {doc.windows.length ? <WindowsTable windows={doc.windows} /> : <p className="text-[12px] text-gray-500">Aluminium work as agreed.</p>}

          {copy === "QUOTATION" && doc.materials.length > 0 && <>
            <DocSectionTitle note="Rates per running foot">Materials</DocSectionTitle>
            <table className={docTable}>
              <thead><tr><th className={`${docTh} w-10`}>#</th><th className={docTh}>Profile</th><th className={`${docTh} ${docNum}`}>Length</th><th className={`${docTh} ${docNum}`}>Rate / ft</th><th className={`${docTh} ${docNum}`}>Amount</th></tr></thead>
              <tbody>
                {doc.materials.map((m, i) => (
                  <tr key={`${m.profile}-${m.detail}-${m.rate}`}>
                    <td className={`${docTd} text-gray-400`}>{i + 1}</td>
                    <td className={docTd}><span className="font-medium text-gray-900">{m.profile}</span>{m.detail && <span className="ml-2 text-[11px] text-gray-500">{m.detail}</span>}</td>
                    <td className={`${docTd} ${docNum}`}>{feet(m.feet)}</td>
                    <td className={`${docTd} ${docNum}`}>{docMoney(m.rate)}</td>
                    <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{docMoney(m.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <DocTotals rows={[
              { label: "Subtotal", value: docMoney(doc.subtotal) },
              ...(doc.discount > 0 ? [{ label: "Discount", value: `− ${docMoney(doc.discount)}` }] : []),
              ...(doc.carriage > 0 ? [{ label: "Carriage", value: docMoney(doc.carriage) }] : []),
              { label: "Total Amount", value: docMoney(doc.total), strong: true },
            ]} />
          </>}

          {copy === "QUOTATION" && !doc.materials.length && <DocTotals rows={[{ label: "Total Amount", value: docMoney(doc.total), strong: true }]} />}
          {copy === "CUSTOMER" && <DocTotals rows={[{ label: "Total Amount", value: docMoney(doc.total), strong: true }]} />}

          {copy === "LABOUR" && <>
            <DocSectionTitle note="Cut lengths in inches">Cutting list</DocSectionTitle>
            {doc.cuts.length ? (
              <table className={docTable}>
                <thead><tr><th className={docTh}>Profile</th><th className={docTh}>Part</th><th className={`${docTh} ${docNum}`}>Cut length</th><th className={`${docTh} ${docNum}`}>Pieces</th></tr></thead>
                <tbody>
                  {doc.cuts.map((c, i) => (
                    <tr key={`${c.profile}-${c.part}-${c.length}`}>
                      <td className={`${docTd} font-semibold text-gray-900`}>{i === 0 || doc.cuts[i - 1].profile !== c.profile ? c.profile : ""}</td>
                      <td className={docTd}>{c.part}</td>
                      <td className={`${docTd} ${docNum} text-[14px] font-bold text-gray-900`}>{inches(c.length)}</td>
                      <td className={`${docTd} ${docNum} text-[14px] font-bold text-gray-900`}>{c.pieces}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="text-[12px] text-gray-500">No cutting list saved for this job.</p>}
            {doc.bars.length > 0 && (
              <p data-pdf-block className="mt-3 text-[11.5px] text-gray-500">Bars to use: {doc.bars.map(([profile, count]) => `${profile} × ${count}`).join(" · ")}</p>
            )}
          </>}

          <DocumentFooter
            signatures={copy === "LABOUR" ? ["Cut by", "Checked by"] : ["Customer Signature", "For Madina Glass"]}
            notes={copy === "QUOTATION" && !confirmed ? "This is a quotation, not a bill. Prices may change if sizes or materials change." : undefined}
          />
        </DocumentSheet>
      )}
    </DocumentModal>
  );
}
