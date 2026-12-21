"use client";

import React, { useEffect, useMemo, useState } from "react";
import { aluminiumApi, AluminiumInvoice, AluminiumWindowType } from "@/lib/api/aluminium";
import { BRAND_BLUE } from "@/components/brand/BrandLogo";
import {
  DocBlock, DocSectionTitle, DocTotals, DocumentFooter, DocumentHeader, DocumentModal, DocumentSheet,
  docMoney, docNum, docTable, docTd, docTh, type DocCopy,
} from "@/components/documents/DocumentKit";
import { downloadSheetPdf } from "@/components/documents/documentExport";
import WindowElevation from "./WindowElevation";
import { buildAluminiumDoc, foot, inch, lengthLabel, round2, sqft, type AluminiumDoc, type DocWindow } from "./aluminiumDocData";
import type { AluminiumQuotation } from "./QuotationForm";

/**
 * Every printable version of an aluminium job, from the same saved quotation:
 *
 *  Customer   Quotation – Drawings   big drawing per window, total and rate per sq ft
 *             Quotation – Detailed   sizes, aluminium with rates, discount, total
 *             Invoice                sizes and the total only (confirmed jobs)
 *  Workshop   Cutting Sheet          every section and piece per window, no amounts
 *             Bar Cutting Plan       which pieces come from each bar, and the waste
 *  Purchase   Aluminium Order        bars to order per section, with rate and amount
 */
export type AluminiumCopy = "DRAWINGS" | "QUOTATION" | "CUSTOMER" | "LABOUR" | "BARS" | "ORDER";

export const ALUMINIUM_COPIES: Array<DocCopy & { id: AluminiumCopy; title: string; confirmedOnly?: boolean }> = [
  { id: "DRAWINGS", group: "Customer", label: "Quotation – Drawings", title: "Quotation", hint: "A large drawing of every window with its size, the total and the rate per sq ft." },
  { id: "QUOTATION", group: "Customer", label: "Quotation – Detailed", title: "Quotation", hint: "Sizes, aluminium sections with rates, discount and the total." },
  { id: "CUSTOMER", group: "Customer", label: "Invoice", title: "Invoice", hint: "Window sizes and the total amount only.", confirmedOnly: true },
  { id: "LABOUR", group: "Workshop", label: "Cutting Sheet", title: "Cutting Sheet", hint: "Every section and piece for each window. No amounts." },
  { id: "BARS", group: "Workshop", label: "Bar Cutting Plan", title: "Bar Cutting Plan", hint: "Which pieces to cut from each bar, and what is left over. No amounts." },
  { id: "ORDER", group: "Purchase", label: "Aluminium Order", title: "Aluminium Order", hint: "Bars to order for each section, with rate per foot and amount." },
];
const SHEET_ID = "aluminium-document-sheet";
// What each copy shows when the quotation sells profiles by length (no windows).
const LENGTH_SALE_HINTS: Partial<Record<AluminiumCopy, string>> = {
  QUOTATION: "Each profile with its length, pieces, rate per foot and amount, then the total.",
  CUSTOMER: "Each profile with its length and pieces, and the total amount only.",
  LABOUR: "Each profile with the length and number of pieces to cut. No amounts.",
};

// Plain hex shades for the sheet (the PDF export cannot read CSS variables).
const TINT = "#F2F6FB";
const TINT_STRONG = "#E6EEF7";
const PIECE = "#DBEAFE";
const PIECE_EDGE = "#93C5FD";

const shortNumber = (value: string) => {
  const match = /^([A-Z]+)-([0-9a-f]{8})-[0-9a-f-]+$/i.exec(value || "");
  return match ? `${match[1]}-${match[2].toUpperCase()}` : value;
};
const LENGTH_NOT_SET = /bar length is not set/i;
const sizeText = (w: DocWindow) => `${inch(w.width)} × ${inch(w.height)}`;

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

function Parties({ doc, label, showPhone = true, right }: { doc: AluminiumDoc; label: string; showPhone?: boolean; right?: React.ReactNode }) {
  return (
    <div data-pdf-block className="mt-4 grid grid-cols-2 gap-8">
      <DocBlock label={label}>
        <p className="text-[15px] font-bold text-gray-900">{doc.customer.name}</p>
        {showPhone && doc.customer.phone && <p>{doc.customer.phone}</p>}
        {doc.customer.address && <p>{doc.customer.address}</p>}
      </DocBlock>
      {right ?? (
        <DocBlock label="Work" align="right">
          <p className="font-semibold text-gray-900">{doc.lengthSale ? "Aluminium by length" : doc.windowType || "Aluminium work"}</p>
          {doc.lengthSale
            ? <p>{doc.totalPieces} piece{doc.totalPieces === 1 ? "" : "s"} · {foot(doc.totalLengthFeet)}</p>
            : <p>{doc.totalWindows} window{doc.totalWindows === 1 ? "" : "s"} · {sqft(doc.totalSqft)} sq ft</p>}
        </DocBlock>
      )}
    </div>
  );
}

/** One line of what the job is made of: company, colour, gauge, glass. */
function SpecStrip({ doc, withCode = false }: { doc: AluminiumDoc; withCode?: boolean }) {
  const cells: Array<[string, string]> = ([
    ["Company", doc.spec.company],
    ["Colour", doc.spec.colour + (doc.spec.code ? ` · ${doc.spec.code}` : "")],
    ["Gauge", doc.spec.gauge],
    ["Glass", [doc.spec.glass, doc.spec.glass2].filter(Boolean).join(" + ")],
    ...(withCode ? [["Jali", doc.spec.jali ? "Yes" : "No"]] as Array<[string, string]> : []),
  ] as Array<[string, string]>).filter(([, value]) => value);
  if (!cells.length) return null;
  return (
    <div data-pdf-block className="mt-3 grid rounded-md border border-gray-200" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))`, background: TINT }}>
      {cells.map(([label, value], i) => (
        <div key={label} className={`px-3 py-1.5 ${i ? "border-l border-gray-200" : ""}`}>
          <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-gray-600">{label}</p>
          <p className="mt-0.5 text-[12px] font-semibold text-gray-900">{value}</p>
        </div>
      ))}
    </div>
  );
}

/** Left of the totals: the quotation note (drafts) above the rate per sq ft. */
function TotalsAside({ doc, note }: { doc: AluminiumDoc; note?: string }) {
  return (
    <div className="flex flex-col gap-3 self-stretch justify-end">
      {note && <p className="text-[11.5px] leading-relaxed text-gray-700">{note}</p>}
      <RatePerSqft doc={doc} />
    </div>
  );
}

function RatePerSqft({ doc }: { doc: AluminiumDoc }) {
  if (doc.totalSqft <= 0) return null;
  return (
    <div className="rounded-md border border-gray-200 px-4 py-3 text-[12px]" style={{ background: TINT }}>
      <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-gray-600">Rate per square foot</p>
      <p className="mt-1 text-gray-800">
        {docMoney(doc.total)} ÷ {sqft(doc.totalSqft)} sq ft = <span className="text-[14px] font-bold text-gray-900">Rs. {round2(doc.ratePerSqft).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
      </p>
    </div>
  );
}

/** Amount rows above the total: aluminium, then each extra charge that was used. */
function chargeRows(doc: AluminiumDoc, aluminiumLabel: string) {
  const glassNote = doc.glassRate > 0 ? ` (${sqft(doc.totalSqft)} sq ft × Rs. ${doc.glassRate.toLocaleString("en-PK")})` : "";
  return [
    { label: aluminiumLabel, value: docMoney(doc.subtotal) },
    ...(doc.hardware > 0 ? [{ label: "Hardware", value: docMoney(doc.hardware) }] : []),
    ...(doc.labour > 0 ? [{ label: "Labour", value: docMoney(doc.labour) }] : []),
    ...(doc.glassCharge > 0 ? [{ label: `Glass${glassNote}`, value: docMoney(doc.glassCharge) }] : []),
    ...(doc.rent > 0 ? [{ label: "Rent", value: docMoney(doc.rent) }] : []),
    ...(doc.carriage > 0 ? [{ label: "Carriage / other", value: docMoney(doc.carriage) }] : []),
    ...(doc.discount > 0 ? [{ label: doc.discountPercent > 0 ? `Discount (${round2(doc.discountPercent)}% on aluminium)` : "Discount", value: `− ${docMoney(doc.discount)}` }] : []),
    { label: "Total Amount", value: docMoney(doc.total), strong: true },
  ];
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p data-pdf-block className="mt-6 rounded-md border border-dashed border-gray-300 px-4 py-6 text-center text-[12px] text-gray-500">{children}</p>;
}

function DraftNote() {
  return (
    <p data-pdf-block className="mt-4 rounded-md border border-gray-300 bg-gray-50 px-4 py-2 text-[11.5px] font-semibold text-gray-700">
      DRAFT — this quotation is not confirmed yet. Check with the office before cutting or ordering.
    </p>
  );
}

// ---------------------------------------------------------------------------
// Customer documents
// ---------------------------------------------------------------------------

function QuotationDrawings({ doc, note }: { doc: AluminiumDoc; note?: string }) {
  return <>
    <Parties doc={doc} label="Prepared for" />
    <SpecStrip doc={doc} />
    <DocSectionTitle note="Sizes in inches">Windows & doors</DocSectionTitle>
    {doc.windows.length ? (
      <div className="grid grid-cols-2 gap-3">
        {doc.windows.map((w) => (
          <div key={w.no} data-pdf-block className="flex flex-col rounded-md border border-gray-200">
            <div className="flex flex-1 items-center justify-center px-3 pb-1.5 pt-3">
              <WindowElevation drawing={w.drawing} width={w.width} height={w.height} maxWidth={260} maxHeight={135} />
            </div>
            <div className="border-t border-gray-200 px-4 py-2" style={{ background: TINT }}>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[13px] font-bold text-gray-900">{w.no}) {w.layout}</p>
                {w.quantity > 1 && <span className="text-[12px] font-bold" style={{ color: BRAND_BLUE }}>× {w.quantity}</span>}
              </div>
              <p className="mt-0.5 text-[12px] text-gray-700">W {inch(w.width)} × H {inch(w.height)} = {w.quantity > 1 ? <>{sqft(w.sqftEach)} sq ft × {w.quantity} = </> : null}<span className="font-semibold text-gray-900">{sqft(w.sqft)} sq ft</span></p>
            </div>
          </div>
        ))}
      </div>
    ) : <Empty>No window sizes saved for this quotation.</Empty>}
    <div data-pdf-block className="mt-4 grid grid-cols-2 items-end gap-6">
      <TotalsAside doc={doc} note={note} />
      <DocTotals rows={chargeRows(doc, "Aluminium work")} />
    </div>
  </>;
}

function WindowsTable({ doc, drawings }: { doc: AluminiumDoc; drawings: boolean }) {
  return (
    <table className={docTable}>
      <thead><tr>
        <th className={`${docTh} w-9`}>#</th>
        <th className={docTh}>Window / Door</th>
        <th className={`${docTh} ${docNum}`}>Size (W × H)</th>
        <th className={`${docTh} ${docNum}`}>Qty</th>
        <th className={`${docTh} ${docNum}`}>Sq ft</th>
      </tr></thead>
      <tbody>
        {doc.groups.map((group) => (
          <React.Fragment key={group.layout}>
            {!drawings && doc.groups.length > 1 && (
              <tr style={{ background: TINT_STRONG }}>
                <td colSpan={4} className={`${docTd} font-bold text-gray-900`}>{group.layout}</td>
                <td className={`${docTd} ${docNum} font-bold text-gray-900`}>{sqft(group.sqft)}</td>
              </tr>
            )}
            {group.windows.map((w) => (
              <tr key={w.no}>
                <td className={`${docTd} text-gray-600`}>{w.no}</td>
                <td className={docTd}>
                  {drawings ? (
                    <span className="flex items-center gap-4">
                      <span className="flex w-[84px] shrink-0 justify-center"><WindowElevation drawing={w.drawing} width={w.width} height={w.height} maxWidth={80} maxHeight={38} dimensions={false} /></span>
                      <span className="font-medium text-gray-900">{w.layout}</span>
                    </span>
                  ) : <span className="font-medium text-gray-900">{w.layout}</span>}
                </td>
                <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{sizeText(w)}</td>
                <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{w.quantity}</td>
                <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{sqft(w.sqft)}</td>
              </tr>
            ))}
          </React.Fragment>
        ))}
        <tr style={{ background: TINT }}>
          <td colSpan={4} className={`${docTd} text-gray-800`}>
            {doc.spec.glass || doc.spec.glass2
              ? <><span className="font-bold text-gray-900">Glass:</span> {[doc.spec.glass, doc.spec.glass2].filter(Boolean).join(" + ")} · </>
              : null}
            <span className="font-bold text-gray-900">Total square feet</span>
          </td>
          <td className={`${docTd} ${docNum} font-black text-gray-900`}>{sqft(doc.totalSqft)}</td>
        </tr>
      </tbody>
    </table>
  );
}

/**
 * The lengths of a length sale. With money: feet, rate per foot and amount
 * (the quotation). Without: profile, length and pieces only (the customer
 * invoice and the cutting sheet).
 */
function LengthsTable({ doc, money }: { doc: AluminiumDoc; money: boolean }) {
  const totalAmount = doc.lengthLines.reduce((sum, line) => sum + line.amount, 0);
  return (
    <table className={docTable}>
      <thead><tr>
        <th className={`${docTh} w-9`}>#</th><th className={docTh}>Section</th>
        <th className={`${docTh} ${docNum}`}>Length</th><th className={`${docTh} ${docNum}`}>Pieces</th><th className={`${docTh} ${docNum}`}>Total ft</th>
        {money && <><th className={`${docTh} ${docNum}`}>Rate / ft</th><th className={`${docTh} ${docNum}`}>Amount</th></>}
      </tr></thead>
      <tbody>
        {doc.lengthLines.map((line) => (
          <tr key={line.no}>
            <td className={`${docTd} text-gray-600`}>{line.no}</td>
            <td className={docTd}><span className="font-medium text-gray-900">{line.profile}</span>{line.detail && <span className="ml-2 text-[11px] text-gray-600">{line.detail}</span>}</td>
            <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{lengthLabel(line.lengthInches)}</td>
            <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{line.pieces}</td>
            <td className={`${docTd} ${docNum}`}>{foot(line.feet)}</td>
            {money && <><td className={`${docTd} ${docNum}`}>{docMoney(line.rate)}</td><td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{docMoney(line.amount)}</td></>}
          </tr>
        ))}
        <tr style={{ background: TINT }}>
          <td colSpan={3} className={`${docTd} font-bold text-gray-900`}>Total</td>
          <td className={`${docTd} ${docNum} font-black text-gray-900`}>{doc.totalPieces}</td>
          <td className={`${docTd} ${docNum} font-black text-gray-900`}>{foot(doc.totalLengthFeet)}</td>
          {money && <><td className={docTd} /><td className={`${docTd} ${docNum} font-black text-gray-900`}>{docMoney(totalAmount)}</td></>}
        </tr>
      </tbody>
    </table>
  );
}

function LengthQuotation({ doc, note }: { doc: AluminiumDoc; note?: string }) {
  return <>
    <Parties doc={doc} label="Prepared for" />
    <SpecStrip doc={doc} />
    <DocSectionTitle note="Rates per running foot">Aluminium by length</DocSectionTitle>
    {doc.lengthLines.length ? <LengthsTable doc={doc} money /> : <Empty>No lengths saved for this quotation.</Empty>}
    <div data-pdf-block className="mt-4 grid grid-cols-2 items-end gap-6">
      <TotalsAside doc={doc} note={note} />
      <DocTotals rows={chargeRows(doc, "Total aluminium")} />
    </div>
  </>;
}

function QuotationDetailed({ doc, drawings, note }: { doc: AluminiumDoc; drawings: boolean; note?: string }) {
  if (doc.lengthSale) return <LengthQuotation doc={doc} note={note} />;
  return <>
    <Parties doc={doc} label="Prepared for" />
    <SpecStrip doc={doc} />
    <DocSectionTitle note="Sizes in inches · area in square feet">Windows & doors</DocSectionTitle>
    {doc.windows.length ? <WindowsTable doc={doc} drawings={drawings} /> : <Empty>No window sizes saved for this quotation.</Empty>}

    {doc.materials.length > 0 && <>
      <DocSectionTitle note="Rates per running foot">Aluminium</DocSectionTitle>
      <table className={docTable}>
        <thead><tr>
          <th className={`${docTh} w-9`}>#</th><th className={docTh}>Section</th><th className={`${docTh} ${docNum}`}>Feet</th>
          <th className={`${docTh} ${docNum}`}>Rate / ft</th><th className={`${docTh} ${docNum}`}>Amount</th>
        </tr></thead>
        <tbody>
          {doc.materials.map((m, i) => (
            <tr key={`${m.profile}-${m.detail}-${m.rate}`}>
              <td className={`${docTd} text-gray-600`}>{i + 1}</td>
              <td className={docTd}><span className="font-medium text-gray-900">{m.profile}</span>{m.detail && <span className="ml-2 text-[11px] text-gray-600">{m.detail}</span>}</td>
              <td className={`${docTd} ${docNum}`}>{foot(m.feet)}</td>
              <td className={`${docTd} ${docNum}`}>{docMoney(m.rate)}</td>
              <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{docMoney(m.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>}

    <div data-pdf-block className="mt-4 grid grid-cols-2 items-end gap-6">
      <TotalsAside doc={doc} note={note} />
      <DocTotals rows={chargeRows(doc, "Total aluminium")} />
    </div>
  </>;
}

function CustomerInvoice({ doc }: { doc: AluminiumDoc }) {
  if (doc.lengthSale) return <>
    <Parties doc={doc} label="Bill to" />
    <DocSectionTitle>Aluminium by length</DocSectionTitle>
    {doc.lengthLines.length ? <LengthsTable doc={doc} money={false} /> : <Empty>Aluminium as agreed.</Empty>}
    <DocTotals rows={[{ label: "Total Amount", value: docMoney(doc.total), strong: true }]} />
  </>;
  return <>
    <Parties doc={doc} label="Bill to" />
    <DocSectionTitle note="Sizes in inches · area in square feet">Windows & doors</DocSectionTitle>
    {doc.windows.length ? <WindowsTable doc={{ ...doc, spec: { ...doc.spec, glass: "", glass2: "" } }} drawings={false} /> : <Empty>Aluminium work as agreed.</Empty>}
    <DocTotals rows={[{ label: "Total Amount", value: docMoney(doc.total), strong: true }]} />
  </>;
}

// ---------------------------------------------------------------------------
// Workshop documents (never show money)
// ---------------------------------------------------------------------------

function CuttingSheet({ doc, drawings }: { doc: AluminiumDoc; drawings: boolean }) {
  if (doc.lengthSale) return <>
    <Parties doc={doc} label="Job for" showPhone={false} />
    <SpecStrip doc={doc} withCode />
    <DocSectionTitle note="See the Bar Cutting Plan for which bar each piece comes from">Pieces to cut</DocSectionTitle>
    {doc.lengthLines.length ? <LengthsTable doc={doc} money={false} /> : <Empty>No lengths saved for this quotation.</Empty>}
  </>;
  if (!doc.hasPlan) return <><Parties doc={doc} label="Job for" showPhone={false} /><Empty>This quotation has no saved cutting list. Open it, press Calculate and save it again.</Empty></>;
  return <>
    <Parties doc={doc} label="Job for" showPhone={false} />
    <SpecStrip doc={doc} withCode />
    <DocSectionTitle note="Cut lengths in inches · [ ] = window number">Cutting per window</DocSectionTitle>
    <div className="space-y-4">
      {doc.windowCuts.map((wc, i) => {
        const w = wc.window;
        return (
          <div key={i} data-pdf-block className="overflow-hidden rounded-md border border-gray-300">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-gray-300 px-4 py-2" style={{ background: TINT_STRONG }}>
              <p className="text-[13.5px] font-bold text-gray-900">{w ? <>[{w.no}] {w.layout} — W {inch(w.width)} × H {inch(w.height)}</> : "All windows"}</p>
              <p className="text-[12px] font-semibold text-gray-700">
                {w && w.quantity > 1 ? (wc.perWindow ? `Qty ${w.quantity} — pieces below are for ONE ${w.drawing === "door" ? "door" : "window"}, cut ${w.quantity} sets` : `Qty ${w.quantity} — pieces below are for all ${w.quantity}`) : "Qty 1"}
                {w?.drawing === "two-pala" && " · Palay 2"}
                {w?.drawing === "two-pala" && doc.spec.jali && " · With jali"}
              </p>
            </div>
            <div className={drawings && w ? "grid grid-cols-[230px_minmax(0,1fr)]" : ""}>
              {drawings && w && (
                <div className="flex items-center justify-center border-r border-gray-200 p-3">
                  <WindowElevation drawing={w.drawing} width={w.width} height={w.height} maxWidth={190} maxHeight={130} />
                </div>
              )}
              <div className="self-start"><table className={docTable}>
                <thead><tr><th className={`${docTh} w-[120px]`}>Section</th><th className={docTh}>Pieces</th></tr></thead>
                <tbody>
                  {wc.sections.map((s) => (
                    <tr key={s.profile}>
                      <td className={`${docTd} align-top text-[13px] font-bold text-gray-900`}>{s.profile}</td>
                      <td className={`${docTd} !align-top`}>
                        <div className="flex flex-wrap gap-1.5">
                          {s.pieces.map((piece) => (
                            <span key={piece.length} className="inline-flex flex-col rounded border px-2 py-1 leading-tight" style={{ background: PIECE, borderColor: PIECE_EDGE }}>
                              <span className="text-[13px] font-bold tabular-nums text-gray-900">{inch(piece.length)} <span className="text-[11.5px] font-semibold text-gray-600">× {piece.count}</span></span>
                              <span className="text-[9.5px] text-gray-500">{piece.parts.join(", ")}</span>
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </div>
          </div>
        );
      })}
    </div>
  </>;
}

function BarPlan({ doc }: { doc: AluminiumDoc }) {
  if (!doc.hasPlan) return <><Parties doc={doc} label="Job for" showPhone={false} /><Empty>This quotation has no saved cutting plan. Open it, press Calculate and save it again.</Empty></>;
  return <>
    <Parties doc={doc} label="Job for" showPhone={false} right={
      <DocBlock label="Bars" align="right">
        <p className="font-semibold text-gray-900">{doc.profileBars.reduce((sum, p) => sum + p.bars.length, 0)} bars · {foot(doc.profileBars.reduce((sum, p) => sum + p.totalFeet, 0))}</p>
        <p>{[doc.spec.colour, doc.spec.gauge].filter(Boolean).join(" · ")}</p>
      </DocBlock>
    } />
    <DocSectionTitle note={`Cut lengths in inches · [ ] = ${doc.lengthSale ? "line" : "window"} number`}>Bars and pieces</DocSectionTitle>
    <div className="space-y-5">
      {doc.profileBars.map((p) => (
        <div key={p.profile}>
          <div data-pdf-block className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 pb-1.5" style={{ borderColor: BRAND_BLUE }}>
            <p className="text-[14px] font-black text-gray-900">{p.profile} <span className="text-[11.5px] font-semibold text-gray-500">({[p.finish, p.gauge].filter(Boolean).join(", ")})</span></p>
            <p className="text-[12px] text-gray-700">{p.lengths.map((l) => `${l.feet} ft × ${l.count}`).join(" , ")} · <span className="font-bold text-gray-900">Total {foot(p.totalFeet)}</span></p>
          </div>
          {p.bars.some((bar) => !bar.fromStock && LENGTH_NOT_SET.test(bar.note || "")) && (
            <p data-pdf-block className="mt-1.5 text-[10.5px] text-gray-500">Bar length is not set for {p.profile}, so &quot;to buy&quot; bars show the exact cut needed. Set it in Aluminium Setup → Companies.</p>
          )}
          <div className="mt-2 space-y-2">
            {p.bars.map((bar, i) => {
              const used = bar.cuts.reduce((sum, c) => sum + c.length, 0);
              const scale = Math.max(bar.lengthInches, used + bar.wasteInches, 1);
              return (
                <div key={i} data-pdf-block className="rounded-md border border-gray-200 px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                    <p><span className="font-bold text-gray-900">Bar {i + 1}</span> · Length <span className="font-semibold text-gray-900">{foot(bar.lengthInches / 12)}</span> · Waste <span className="font-semibold text-gray-900">{inch(bar.wasteInches)}</span></p>
                    <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide" style={bar.fromStock ? { background: "#ECFDF3", color: "#027A48" } : { background: "#F2F4F7", color: "#344054" }}>
                      {bar.fromStock ? "From stock" : "To buy"}
                    </span>
                  </div>
                  {/* The bar drawn to scale: each piece, then the leftover */}
                  <div className="mt-1.5 flex h-8 w-full overflow-hidden rounded border border-gray-400 bg-white">
                    {bar.cuts.map((c, j) => (
                      <div key={j} className="flex min-w-0 items-center justify-center border-r-2 border-white px-0.5 text-[10.5px] font-bold text-gray-900"
                        style={{ width: `${(c.length / scale) * 100}%`, background: PIECE }}>
                        <span className="truncate">{inch(c.length)}{c.window ? ` [${c.window}]` : ""}</span>
                      </div>
                    ))}
                    {bar.wasteInches > 0 && (
                      <div className="flex min-w-0 flex-1 items-center justify-center text-[10px] text-gray-500"
                        style={{ background: "repeating-linear-gradient(135deg, #f3f4f6 0 4px, #e5e7eb 4px 8px)" }}>
                        <span className="truncate">{inch(bar.wasteInches)}</span>
                      </div>
                    )}
                  </div>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-gray-700">
                    {bar.cuts.map((c, j) => <span key={j}>{j > 0 && ", "}<span className="font-semibold text-gray-900">{inch(c.length)}</span>{c.window ? <sub className="ml-0.5 text-[9px] text-gray-500">[{c.window}]</sub> : null}</span>)}
                  </p>
                  {!bar.fromStock && bar.note && !LENGTH_NOT_SET.test(bar.note) && <p className="mt-1 text-[10.5px] text-gray-500">{bar.note}</p>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  </>;
}

// ---------------------------------------------------------------------------
// Purchase
// ---------------------------------------------------------------------------

function OrderSheet({ doc, toBuyOnly }: { doc: AluminiumDoc; toBuyOnly: boolean }) {
  if (!doc.hasPlan) return <Empty>This quotation has no saved cutting plan, so there is nothing to order.</Empty>;
  const lines = doc.profileBars.map((p) => {
    const bars = toBuyOnly ? p.bars.filter((b) => !b.fromStock) : p.bars;
    const totalFeet = round2(bars.reduce((sum, b) => sum + b.lengthInches, 0) / 12);
    const lengths = new Map<number, number>();
    for (const b of bars) { const ft = round2(b.lengthInches / 12); lengths.set(ft, (lengths.get(ft) || 0) + 1); }
    const rate = doc.order.find((o) => o.profile === p.profile)?.rate || 0;
    return {
      profile: p.profile, gauge: p.gauge, bars: bars.length, totalFeet, rate, amount: round2(totalFeet * rate),
      lengths: [...lengths.entries()].sort((a, b) => b[0] - a[0]),
      inStock: bars.filter((b) => b.fromStock).length, toBuy: bars.filter((b) => !b.fromStock).length,
      lengthMissing: doc.order.find((o) => o.profile === p.profile)?.lengthMissing && bars.some((b) => !b.fromStock),
    };
  }).filter((l) => l.bars > 0);
  const totalBars = lines.reduce((s, l) => s + l.bars, 0);
  const totalFeet = round2(lines.reduce((s, l) => s + l.totalFeet, 0));
  const totalAmount = lines.reduce((s, l) => s + l.amount, 0);
  const missing = lines.filter((l) => l.lengthMissing).map((l) => l.profile);

  return <>
    <div data-pdf-block className="mt-6 grid grid-cols-2 gap-8">
      <DocBlock label="Aluminium">
        <table className="text-[12.5px]"><tbody>
          {([["Company", doc.spec.company], ["Colour", [doc.spec.colour, doc.spec.code].filter(Boolean).join(" ")], ["Gauge", doc.spec.gauge]] as Array<[string, string]>)
            .filter(([, v]) => v).map(([k, v]) => <tr key={k}><td className="pr-4 font-bold text-gray-900">{k}</td><td>{v}</td></tr>)}
        </tbody></table>
      </DocBlock>
      <DocBlock label="For job" align="right">
        <p className="font-semibold text-gray-900">{doc.customer.name}</p>
        <p>{toBuyOnly ? "Only bars not in stock" : "All bars for this job"}</p>
      </DocBlock>
    </div>
    <DocSectionTitle note="Bar lengths in feet">Sections to order</DocSectionTitle>
    {lines.length ? (
      <table className={docTable}>
        <thead><tr>
          <th className={`${docTh} w-9`}>#</th><th className={docTh}>Section</th><th className={docTh}>Gauge</th><th className={docTh}>Lengths</th>
          <th className={`${docTh} ${docNum}`}>Bars</th><th className={`${docTh} ${docNum}`}>Total ft</th><th className={`${docTh} ${docNum}`}>Rate / ft</th><th className={`${docTh} ${docNum}`}>Amount</th>
        </tr></thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={l.profile}>
              <td className={`${docTd} text-gray-600`}>{i + 1}</td>
              <td className={docTd}>
                <span className="font-bold text-gray-900">{l.profile}</span>
                {!toBuyOnly && <span className="block text-[10.5px] text-gray-500">{[l.inStock && `${l.inStock} in stock`, l.toBuy && `${l.toBuy} to buy`].filter(Boolean).join(" · ")}</span>}
              </td>
              <td className={docTd}>{l.gauge}</td>
              <td className={`${docTd} whitespace-nowrap`}>{l.lengths.map(([ft, n]) => `${ft} × ${n}`).join(" , ")}</td>
              <td className={`${docTd} ${docNum}`}>{l.bars}</td>
              <td className={`${docTd} ${docNum}`}>{l.totalFeet}</td>
              <td className={`${docTd} ${docNum}`}>{l.rate > 0 ? docMoney(l.rate) : "—"}</td>
              <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{l.rate > 0 ? docMoney(l.amount) : "—"}</td>
            </tr>
          ))}
          <tr style={{ background: TINT }}>
            <td colSpan={4} className={`${docTd} font-bold text-gray-900`}>Total</td>
            <td className={`${docTd} ${docNum} font-black text-gray-900`}>{totalBars}</td>
            <td className={`${docTd} ${docNum} font-black text-gray-900`}>{totalFeet}</td>
            <td className={docTd} />
            <td className={`${docTd} ${docNum} font-black text-gray-900`}>{docMoney(totalAmount)}</td>
          </tr>
        </tbody>
      </table>
    ) : <Empty>Every bar for this job is already in stock. Nothing to order.</Empty>}
    {missing.length > 0 && (
      <p data-pdf-block className="mt-3 text-[11px] text-gray-500">
        Bar length is not set for {missing.join(", ")}, so the length shown is the cut needed, not a standard bar. Set it in Aluminium Setup → Companies.
      </p>
    )}
    {lines.length > 0 && <DocTotals rows={[{ label: "Order Amount", value: docMoney(totalAmount), strong: true }]} />}
  </>;
}

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
      <span className="relative inline-flex">
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-5 w-9 rounded-full bg-gray-200 transition peer-checked:bg-brand-500 dark:bg-gray-700" />
        <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
      </span>
      {label}
    </label>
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
  const [quoteDrawings, setQuoteDrawings] = useState(true);
  const [cuttingDrawings, setCuttingDrawings] = useState(true);
  const [toBuyOnly, setToBuyOnly] = useState(false);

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
  const doc = useMemo(() => buildAluminiumDoc(quotation, invoice, windowTypes), [quotation, invoice, windowTypes]);
  // A length sale has no windows to draw.
  const copies = ALUMINIUM_COPIES.filter((c) => (confirmed || !c.confirmedOnly) && !(doc.lengthSale && c.id === "DRAWINGS"))
    .map((c) => { const hint = doc.lengthSale ? LENGTH_SALE_HINTS[c.id] : undefined; return hint ? { ...c, hint } : c; });
  const current = copies.find((c) => c.id === copy) || copies[0];
  const ready = isOpen && !loading && (!invoiceId || invoice);
  const number = current.id === "CUSTOMER" ? invoice?.invoiceNumber || "" : shortNumber(quotation?.quotationNumber || invoice?.invoiceNumber || "");
  const date = current.id === "CUSTOMER" ? invoice?.createdAt || quotation?.createdAt : quotation?.createdAt || invoice?.createdAt;
  const fileName = (id: string) => `${number}-${(ALUMINIUM_COPIES.find((c) => c.id === id)?.label || id).replace(/[^a-z0-9]+/gi, "-")}`;
  const workshop = current.id === "LABOUR" || current.id === "BARS";
  const quoteNote = confirmed ? undefined : "This is a quotation, not a bill. Prices may change if sizes or materials change.";

  // Downloads started from the list: wait until the sheet is on screen.
  useEffect(() => {
    if (!ready || !downloadRequest || downloadRequest.copy !== current.id) return;
    const timer = setTimeout(async () => {
      const node = document.getElementById(SHEET_ID);
      if (node) await downloadSheetPdf(node, fileName(current.id));
      onDownloadHandled?.();
    }, 200);
    return () => clearTimeout(timer);
  }, [ready, downloadRequest?.key, current.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  const status = invoice ? ({ PAID: "Paid", PARTIAL: "Partly paid", PENDING: "Unpaid", CANCELLED: "Cancelled" } as Record<string, string>)[invoice.status] || invoice.status : "Draft";
  const options = doc.lengthSale && (current.id === "QUOTATION" || current.id === "LABOUR") ? null
    : current.id === "QUOTATION" ? <Toggle checked={quoteDrawings} onChange={setQuoteDrawings} label="Show drawings" />
    : current.id === "LABOUR" ? <Toggle checked={cuttingDrawings} onChange={setCuttingDrawings} label="Show drawings" />
    : current.id === "ORDER" ? <Toggle checked={toBuyOnly} onChange={setToBuyOnly} label="Only bars not in stock" />
    : null;

  return (
    <DocumentModal
      isOpen={isOpen}
      onClose={onClose}
      title={confirmed ? "Confirmed Quotation" : "Saved Quotation"}
      subtitle={`${doc.customer.name} · ${shortNumber(quotation?.quotationNumber || invoice?.invoiceNumber || "")}`}
      copies={copies}
      copy={current.id}
      onCopyChange={(c) => setCopy(c as AluminiumCopy)}
      fileName={fileName}
      sheetId={SHEET_ID}
      options={options}
      sidePanel={invoice ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Total", docMoney(invoice.billValue)], ["Paid", docMoney(invoice.paidAmount)], ["Balance", docMoney(invoice.balance)], ["Payment", status]].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-gray-50 px-4 py-3 dark:bg-white/5"><p className="text-xs text-gray-500 dark:text-gray-400">{label}</p><p className="mt-0.5 font-semibold text-gray-900 dark:text-white">{value}</p></div>
          ))}
          <p className="col-span-full text-xs text-gray-400">Staff only. Never printed.</p>
        </div>
      ) : undefined}
    >
      {!ready ? (
        <div className="mx-auto h-[600px] max-w-[794px] animate-pulse rounded bg-white" />
      ) : (
        <DocumentSheet id={SHEET_ID}>
          <DocumentHeader title={current.title} number={number} date={date} />
          {!confirmed && (workshop || current.id === "ORDER") && <DraftNote />}

          {current.id === "DRAWINGS" && <QuotationDrawings doc={doc} note={quoteNote} />}
          {current.id === "QUOTATION" && <QuotationDetailed doc={doc} drawings={quoteDrawings} note={quoteNote} />}
          {current.id === "CUSTOMER" && <CustomerInvoice doc={doc} />}
          {current.id === "LABOUR" && <CuttingSheet doc={doc} drawings={cuttingDrawings} />}
          {current.id === "BARS" && <BarPlan doc={doc} />}
          {current.id === "ORDER" && <OrderSheet doc={doc} toBuyOnly={toBuyOnly} />}

          <DocumentFooter
            signatures={workshop ? ["Cut by", "Checked by"] : current.id === "ORDER" ? ["Ordered by", "Received by"] : ["Customer Signature", "For Madina Glass"]}
          />
        </DocumentSheet>
      )}
    </DocumentModal>
  );
}
