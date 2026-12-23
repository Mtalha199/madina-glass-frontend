"use client";
import React, { useEffect, useMemo, useState } from "react";
import { Modal } from "../ui/modal";
import { Loader } from "lucide-react";
import { estimatesApi } from "@/lib/api/estimate";
import {
  DocBlock, DocSectionTitle, DocTotals, DocumentFooter, DocumentHeader, DocumentModal, DocumentSheet,
  docMoney, docNum, docTable, docTd, docTh,
} from "../documents/DocumentKit";
import { printSheet } from "../documents/documentExport";

const SHEET_ID = "glass-estimate-sheet";

export default function ViewEstimateModal({ isOpen, onClose, estimateId, printRequest, onPrintRequestHandled }: any) {
  const [estimate, setEstimate] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [handledPrintRequestKey, setHandledPrintRequestKey] = useState<number | null>(null);

  const MARKET_SIZE_STEPS = [6, 9, 12, 15, 18, 21, 24, 28, 30, 33, 36, 42, 45, 48, 54, 60, 66, 72, 78, 84, 90, 96, 102, 108, 114, 120, 126, 132, 138, 144];

  const getSizeLimits = (thickness: string) => {
    if (String(thickness) === "3") return { maxWidth: 78, maxHeight: 96 };
    return { maxWidth: 144, maxHeight: 144 };
  };

  const getRoundedMarketSize = (actual: number, maxAllowed: number) => {
    const value = Number(actual);
    if (!value) return null;
    if (value > maxAllowed) return null;
    return MARKET_SIZE_STEPS.find((size) => value <= size && size <= maxAllowed) ?? null;
  };

  const getStandardSizeForActual = (actualWidth: number, actualHeight: number, thickness: string, glassType: string) => {
    const limits = getSizeLimits(thickness);
    const stdWidth = getRoundedMarketSize(actualWidth, limits.maxWidth);
    const stdHeight = getRoundedMarketSize(actualHeight, limits.maxHeight);

    if (!actualWidth || !actualHeight) return "—";
    if (!stdWidth || !stdHeight) return "Oversize";

    return `${stdWidth}\" x ${stdHeight}\"`;
  };

  const getStdSizeLabel = (item: any) => {
    if (item?.standardSize) return item.standardSize;
    if (item?.SWidth && item?.SHeight) return `${item.SWidth} x ${item.SHeight}`;
    return getStandardSizeForActual(Number(item?.width || 0), Number(item?.height || 0), String(item?.glassThickness || "5"), String(item?.glassType || "CLEAR"));
  };

  const getItemGroupKey = (item: any) => {
    const thicknessRaw = String(item?.glassThickness || "").trim();
    const thickness = thicknessRaw ? `${thicknessRaw}mm` : "";
    const shade = String(item?.glassShade || item?.glassType || "").trim();
    const name = String(item?.itemName || "").trim();
    const polish = item?.polish ? " · POLISH" : "";
    if (thickness && shade) return `${thickness} ${shade}${polish}`;
    if (thickness) return `${thickness}${polish}`;
    if (shade) return `${shade}${polish}`;
    return `${name || "UNSPECIFIED"}${polish}`;
  };

  const loadEstimate = async () => {
    if (!estimateId) return;
    const res = await estimatesApi.getEstimateById(estimateId);
    setEstimate(res.data || res);
  };

  useEffect(() => {
    if (isOpen && estimateId) {
      setLoading(true);
      loadEstimate().finally(() => setLoading(false));
    }
  }, [isOpen, estimateId]);

  const totals = useMemo(() => {
    const items = estimate?.items || [];
    return {
      qty: items.reduce((acc: number, item: any) => acc + Number(item.qtyPcs || 0), 0),
      sqft: Number(items.reduce((acc: number, item: any) => acc + Number(item.totalSqft || 0), 0).toFixed(2)),
    };
  }, [estimate?.items]);

  const groupedRows = useMemo(() => {
    const groups = new Map<
      string,
      { items: Array<{ item: any; index: number }>; qty: number; sqft: number }
    >();

    (estimate?.items || []).forEach((item: any, index: number) => {
      const key = getItemGroupKey(item);
      if (!groups.has(key)) {
        groups.set(key, { items: [], qty: 0, sqft: 0 });
      }
      const current = groups.get(key)!;
      current.items.push({ item, index });
      current.qty += Number(item?.qtyPcs || 0);
      current.sqft += Number(item?.totalSqft || 0);
    });

    const rows: Array<{
      type: "group" | "item" | "summary";
      key: string;
      item?: any;
      index?: number;
      qty?: number;
      sqft?: number;
    }> = [];

    groups.forEach((value, key) => {
      rows.push({ type: "group", key });
      value.items.forEach(({ item, index }) => rows.push({ type: "item", key, item, index }));
      rows.push({
        type: "summary",
        key,
        qty: value.qty,
        sqft: Number(value.sqft.toFixed(2)),
      });
    });

    return rows;
  }, [estimate?.items]);

  const subTotal = useMemo(() => {
    if (!estimate?.items) return 0;
    return estimate.items.reduce((acc: number, item: any) => acc + Number(item.value || 0), 0);
  }, [estimate]);

  const discountPercent = useMemo(() => {
    if (estimate?.discountPercent !== undefined && estimate?.discountPercent !== null) return Number(estimate.discountPercent) || 0;
    if (!subTotal) return 0;
    return Number((((Number(estimate?.discount || 0) / subTotal) * 100) || 0).toFixed(2));
  }, [estimate, subTotal]);

  const billValue = Number(estimate?.billValue || 0);
  const number = estimate?.estimateNumber || `EST-${estimate?.id || ""}`;

  useEffect(() => {
    if (!isOpen || !estimate || !printRequest?.key) return;
    if (handledPrintRequestKey === printRequest.key) return;
    setHandledPrintRequestKey(printRequest.key);
    setTimeout(() => { const node = document.getElementById(SHEET_ID); if (node) printSheet(node); }, 200);
    onPrintRequestHandled?.();
  }, [isOpen, estimate, printRequest, handledPrintRequestKey, onPrintRequestHandled]);

  if (loading) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} className="max-w-[960px]">
        <div className="p-8 flex items-center justify-center min-h-[220px]"><Loader className="animate-spin" /></div>
      </Modal>
    );
  }

  if (!estimate) return null;

  const team = [["Cutter", estimate.cutterName], ["Fitter", estimate.fitterName], ["Driver", estimate.driverName]].filter(([, name]) => name) as string[][];

  return (
    <DocumentModal
      isOpen={isOpen}
      onClose={onClose}
      title="Glass Quotation"
      subtitle={`${estimate.name || "Customer"} · ${number}`}
      copies={[{ id: "QUOTATION", label: "Quotation", hint: "Sizes with sqft, rates and the full price" }]}
      copy="QUOTATION"
      onCopyChange={() => undefined}
      fileName={() => `${number}-Quotation`}
      sheetId={SHEET_ID}
    >
      <DocumentSheet id={SHEET_ID}>
        <DocumentHeader title="Quotation" number={number} date={estimate.date || estimate.createdAt} />

        <div data-pdf-block className="mt-6 grid grid-cols-2 gap-8">
          <DocBlock label="Prepared for">
            <p className="text-[15px] font-bold text-gray-900">{estimate.name || "—"}</p>
            {estimate.phone && <p>{estimate.phone}</p>}
            {estimate.address && <p>{estimate.address}</p>}
          </DocBlock>
          <DocBlock label="Order" align="right">
            <p className="font-semibold text-gray-900">{totals.qty.toLocaleString()} piece{totals.qty === 1 ? "" : "s"} · {totals.sqft.toLocaleString()} sqft</p>
            {estimate.admin?.name && <p><span className="text-gray-400">Prepared by:</span> {estimate.admin.name}</p>}
            {team.map(([label, name]) => <p key={label}><span className="text-gray-400">{label}:</span> {name}</p>)}
          </DocBlock>
        </div>

        <DocSectionTitle note="Sizes in inches">Glass &amp; rates</DocSectionTitle>
        <table className={docTable}>
          <thead>
            <tr>
              <th className={`${docTh} w-12`}>#</th>
              <th className={docTh}>Item</th>
              <th className={`${docTh} ${docNum}`}>Size (W × H)</th>
              <th className={`${docTh} ${docNum}`}>Std size</th>
              <th className={`${docTh} ${docNum}`}>Qty</th>
              <th className={`${docTh} ${docNum}`}>Sqft</th>
              <th className={`${docTh} ${docNum}`}>Rate</th>
              <th className={`${docTh} ${docNum}`}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {groupedRows.map((row, idx) => {
              if (row.type === "group") {
                return <tr key={`g-${row.key}-${idx}`}><td colSpan={8} className="border-b border-gray-200 bg-gray-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-700">{row.key}</td></tr>;
              }
              if (row.type === "summary") {
                return (
                  <tr key={`s-${row.key}-${idx}`}>
                    <td colSpan={4} className="border-b-2 border-gray-200 px-3 py-1.5 text-right text-[11px] font-semibold uppercase tracking-wider text-gray-500">{row.key} total</td>
                    <td className={`border-b-2 border-gray-200 px-3 py-1.5 ${docNum} font-bold text-gray-900`}>{Number(row.qty || 0).toLocaleString()}</td>
                    <td className={`border-b-2 border-gray-200 px-3 py-1.5 ${docNum} font-bold text-gray-900`}>{Number(row.sqft || 0).toLocaleString()}</td>
                    <td className="border-b-2 border-gray-200" colSpan={2} />
                  </tr>
                );
              }
              const item = row.item;
              return (
                <tr key={`i-${row.index}`}>
                  <td className={`${docTd} text-gray-400`}>{item.SerialNum || (row.index ?? 0) + 1}</td>
                  <td className={`${docTd} font-medium text-gray-900`}>{item.itemName}{item.polish ? " + Polish" : ""}</td>
                  <td className={`${docTd} ${docNum}`}>{item.width}&quot; × {item.height}&quot;</td>
                  <td className={`${docTd} ${docNum} text-gray-500`}>{getStdSizeLabel(item)}</td>
                  <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{item.qtyPcs}</td>
                  <td className={`${docTd} ${docNum}`}>{Number(item.totalSqft || 0).toLocaleString()}</td>
                  <td className={`${docTd} ${docNum}`}>
                    {docMoney(item.rate)}
                    {item.polish && Number(item.polishRate) > 0 && <div className="text-[10.5px] text-gray-500">+ polish {docMoney(item.polishRate)}</div>}
                  </td>
                  <td className={`${docTd} ${docNum} font-semibold text-gray-900`}>{docMoney(item.value)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <DocTotals rows={[
          { label: "Total pieces · sqft", value: `${totals.qty.toLocaleString()} · ${totals.sqft.toLocaleString()}` },
          { label: "Subtotal", value: docMoney(subTotal) },
          ...(Number(estimate.discount) > 0 ? [{ label: `Discount (${discountPercent.toFixed(2)}%)`, value: `− ${docMoney(estimate.discount)}` }] : []),
          ...(Number(estimate.carriage) > 0 ? [{ label: "Carriage", value: docMoney(estimate.carriage) }] : []),
          { label: "Total Amount", value: docMoney(billValue), strong: true },
        ]} />

        <DocumentFooter
          notes={<>
            {estimate.remarks && <p className="mb-1 whitespace-pre-line">{estimate.remarks}</p>}
            <p>This is a quotation, not a bill. Prices may change if sizes or glass type change.</p>
          </>}
        />
      </DocumentSheet>
    </DocumentModal>
  );
}
