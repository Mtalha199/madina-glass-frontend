"use client";
import React, { useEffect, useRef } from "react";
import { TrashIcon } from "lucide-react";
import Button from "@/components/ui/button/Button";
import {
  GLASS_TYPES,
  GlassCatalog,
  GlassLine,
  applyListRate,
  cleanNumber,
  lineAfter,
  linesTotals,
  recalcLine,
} from "@/lib/glass/lines";

const box =
  "h-9 rounded-md border border-gray-300 bg-transparent px-2 text-sm text-gray-900 focus:border-brand-300 focus:outline-hidden focus:ring-2 focus:ring-brand-500/10 disabled:bg-gray-50 disabled:text-gray-400 dark:border-gray-700 dark:text-white/90 dark:disabled:bg-white/5";
const numBox = `${box} text-right tabular-nums`;
const money = (value: number) => `Rs. ${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

type Props = {
  lines: GlassLine[];
  onChange: (lines: GlassLine[]) => void;
  catalog: GlassCatalog;
  title?: string;
};

/**
 * The glass lines of a bill or estimate. Type the width, height and pieces;
 * the rate comes from Glass Rates. Enter moves to the next line, and on the
 * last line adds a new one.
 */
export default function GlassItemsTable({ lines, onChange, catalog, title = "Glass items" }: Props) {
  const tableRef = useRef<HTMLTableSectionElement>(null);
  const focusLine = useRef<number | null>(null);

  useEffect(() => {
    if (focusLine.current === null) return;
    const input = tableRef.current?.querySelector<HTMLInputElement>(`[data-line="${focusLine.current}"][data-field="width"]`);
    focusLine.current = null;
    input?.focus();
    input?.select();
  }, [lines.length]);

  const update = (index: number, patch: Partial<GlassLine>) => {
    const next = [...lines];
    let line: GlassLine = { ...next[index], ...patch };
    const glassChanged = "glassType" in patch || "glassThickness" in patch || "glassShade" in patch;
    if ("glassType" in patch) {
      line.glassShade = catalog.shadesFor(String(patch.glassType))[0];
      if (!catalog.thicknessFor(String(patch.glassType)).includes(line.glassThickness)) line.glassThickness = "";
    }
    if (glassChanged) line.isStdManual = false;
    if ("SWidth" in patch || "SHeight" in patch) line.isStdManual = true;
    line = recalcLine(line, catalog);
    if (glassChanged) {
      line = recalcLine(applyListRate(line, catalog), catalog);
    } else if (patch.polish === true && !Number(line.polishRate)) {
      const listed = catalog.find(line.glassType, line.glassThickness, line.glassShade);
      if (listed && listed.polishRate > 0) line = recalcLine({ ...line, polishRate: String(listed.polishRate) }, catalog);
    }
    next[index] = line;
    onChange(next);
  };

  const addLine = () => {
    focusLine.current = lines.length;
    onChange([...lines, lineAfter(lines[lines.length - 1], catalog)]);
  };

  const removeLine = (index: number) => {
    if (lines.length <= 1) return;
    onChange(lines.filter((_, i) => i !== index));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTableSectionElement>) => {
    if (event.key !== "Enter") return;
    const target = event.target as HTMLElement;
    const index = Number(target.getAttribute("data-line"));
    if (!Number.isInteger(index)) return;
    event.preventDefault();
    if (index >= lines.length - 1) {
      addLine();
    } else {
      const input = tableRef.current?.querySelector<HTMLInputElement>(`[data-line="${index + 1}"][data-field="width"]`);
      input?.focus();
      input?.select();
    }
  };

  const totals = linesTotals(lines);

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-800">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-4 py-3 dark:border-gray-800">
        <h5 className="text-sm font-semibold text-brand-500">{title}</h5>
        <p className="text-xs text-gray-500 dark:text-gray-400">Press Enter to go to the next line. Rates come from Glass Rates. Sq ft uses the market size (Std W × Std H).</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1180px] text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-600 dark:bg-gray-800 dark:text-gray-300">
            <tr>
              <th className="p-2 text-left">Serial</th>
              <th className="p-2 text-left">Type</th>
              <th className="p-2 text-left">mm</th>
              <th className="p-2 text-left">Colour</th>
              <th className="p-2 text-right">W (in)</th>
              <th className="p-2 text-right">H (in)</th>
              <th className="p-2 text-right">Pcs</th>
              <th className="p-2 text-right">Std W</th>
              <th className="p-2 text-right">Std H</th>
                            <th className="p-2 text-right">Sq ft</th>
              <th className="p-2 text-right">Rate/sqft</th>
              <th className="p-2 text-left">Polish/sqft</th>
              <th className="p-2 text-right">Amount</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody ref={tableRef} onKeyDown={onKeyDown}>
            {lines.map((line, idx) => {
              const fixedShade = line.glassType === "CLEAR" || (line.glassType === "MIRROR" && catalog.shadesFor("MIRROR").length === 1);
              return (
                <tr key={idx} className="border-t border-gray-100 align-middle dark:border-gray-800">
                  <td className="p-1">
                    <input data-line={idx} className={`${box} w-14`} aria-label={`Line ${idx + 1} serial`} value={line.SerialNum} onChange={(e) => update(idx, { SerialNum: e.target.value })} />
                  </td>
                  <td className="p-1">
                    <select data-line={idx} className={`${box} w-[6.5rem]`} aria-label={`Line ${idx + 1} glass type`} value={line.glassType} onChange={(e) => update(idx, { glassType: e.target.value })}>
                      {GLASS_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                    </select>
                  </td>
                  <td className="p-1">
                    <select data-line={idx} className={`${box} w-20`} aria-label={`Line ${idx + 1} thickness`} value={line.glassThickness} onChange={(e) => update(idx, { glassThickness: e.target.value })}>
                      {catalog.thicknessFor(line.glassType).map((mm) => <option key={mm} value={mm}>{mm} mm</option>)}
                    </select>
                  </td>
                  <td className="p-1">
                    <select data-line={idx} className={`${box} w-40`} aria-label={`Line ${idx + 1} colour`} value={line.glassShade} disabled={fixedShade} onChange={(e) => update(idx, { glassShade: e.target.value })}>
                      {catalog.shadesFor(line.glassType).map((shade) => <option key={shade} value={shade}>{shade}</option>)}
                    </select>
                  </td>
                  <td className="p-1 text-right">
                    <input data-line={idx} data-field="width" inputMode="decimal" className={`${numBox} w-20`} aria-label={`Line ${idx + 1} width`} placeholder="0" value={line.width} onChange={(e) => update(idx, { width: cleanNumber(e.target.value) })} />
                  </td>
                  <td className="p-1 text-right">
                    <input data-line={idx} inputMode="decimal" className={`${numBox} w-20`} aria-label={`Line ${idx + 1} height`} placeholder="0" value={line.height} onChange={(e) => update(idx, { height: cleanNumber(e.target.value) })} />
                  </td>
                  <td className="p-1 text-right">
                    <input data-line={idx} inputMode="numeric" className={`${numBox} w-14`} aria-label={`Line ${idx + 1} pieces`} placeholder="1" value={line.qtyPcs} onChange={(e) => update(idx, { qtyPcs: cleanNumber(e.target.value, false) })} />
                  </td>
                  <td className="p-1 text-right">
                    <input data-line={idx} inputMode="decimal" className={`${numBox} w-16`} aria-label={`Line ${idx + 1} standard width`} placeholder="Auto" value={line.SWidth} onChange={(e) => update(idx, { SWidth: cleanNumber(e.target.value) })} />
                  </td>
                  <td className="p-1 text-right">
                    <input data-line={idx} inputMode="decimal" className={`${numBox} w-16`} aria-label={`Line ${idx + 1} standard height`} placeholder="Auto" value={line.SHeight} onChange={(e) => update(idx, { SHeight: cleanNumber(e.target.value) })} />
                    {line.standardSize === "Oversize" && <div className="mt-0.5 text-[11px] font-medium text-red-600">Oversize</div>}
                  </td>
                  <td className="p-1 text-right font-mono tabular-nums text-gray-900 dark:text-white">{line.totalSqft.toLocaleString()}</td>
                  <td className="p-1 text-right">
                    <input data-line={idx} inputMode="decimal" className={`${numBox} w-20`} aria-label={`Line ${idx + 1} rate per sq ft`} placeholder="0" value={line.rate} onChange={(e) => update(idx, { rate: cleanNumber(e.target.value) })} />
                  </td>
                  <td className="p-1">
                    <div className="flex items-center gap-2">
                      <label className="flex cursor-pointer items-center gap-1 text-xs font-medium text-gray-700 dark:text-gray-300">
                        <input data-line={idx} type="checkbox" className="h-4 w-4 accent-brand-500" checked={line.polish} onChange={(e) => update(idx, { polish: e.target.checked })} />
                        Polish
                      </label>
                      <input
                        data-line={idx}
                        inputMode="decimal"
                        className={`${numBox} w-16`}
                        aria-label={`Line ${idx + 1} polish rate per sq ft`}
                        placeholder="0"
                        disabled={!line.polish}
                        value={line.polish ? line.polishRate : ""}
                        onChange={(e) => update(idx, { polishRate: cleanNumber(e.target.value) })}
                      />
                    </div>
                  </td>
                  <td className="whitespace-nowrap p-1 text-right font-semibold tabular-nums text-gray-900 dark:text-white">
                    {money(line.value)}
                    {line.polish && line.polishValue > 0 && <div className="text-[11px] font-normal text-gray-500">incl. polish {money(line.polishValue)}</div>}
                  </td>
                  <td className="p-1 text-center">
                    <button type="button" onClick={() => removeLine(idx)} disabled={lines.length <= 1} aria-label={`Remove line ${idx + 1}`} className="rounded p-1 text-red-500 hover:bg-red-50 disabled:opacity-30 dark:hover:bg-red-500/10">
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-gray-200 bg-gray-50 text-sm font-semibold text-gray-900 dark:border-gray-700 dark:bg-white/5 dark:text-white">
              <td className="p-2" colSpan={6}>Total</td>
              <td className="p-2 text-right tabular-nums">{totals.pieces.toLocaleString()} pcs</td>
              <td className="p-2" colSpan={2} />
              <td className="whitespace-nowrap p-2 text-right tabular-nums">{totals.sqft.toLocaleString()} sq ft</td>
              <td className="p-2" />
              <td className="p-2 text-xs font-medium text-gray-500">{totals.polishSqft > 0 ? `Polish ${totals.polishSqft.toLocaleString()} sq ft` : ""}</td>
              <td className="whitespace-nowrap p-2 text-right tabular-nums">{money(totals.subTotal)}</td>
              <td className="p-2" />
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="border-t border-gray-200 px-4 py-3 dark:border-gray-800">
        <Button type="button" variant="outline" size="sm" onClick={addLine}>+ Add line</Button>
      </div>
    </div>
  );
}
