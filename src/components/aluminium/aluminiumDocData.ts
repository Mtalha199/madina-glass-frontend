import type { AluminiumInvoice, AluminiumWindowType } from "@/lib/api/aluminium";
import { DRAWINGS, PROFILE_LABELS, type DrawingCode } from "./WindowDesignFields";
import type { AluminiumQuotation } from "./QuotationForm";

// Turns a saved quotation (and its bill, once confirmed) into the figures
// every aluminium document prints. Nothing here is invented: rows only come
// from the quotation's sizes, cutting plan and priced items.

export const round2 = (value: number) => Math.round((Number(value) || 0) * 100) / 100;
export const inch = (value: number) => `${round2(value)}″`;
export const foot = (value: number) => `${round2(value)} ft`;
export const sqft = (value: number) => round2(value).toLocaleString("en-PK", { maximumFractionDigits: 2 });

export type DocWindow = {
  /** 1-based number printed on every document, e.g. [2]. */
  no: number;
  drawing: DrawingCode;
  layout: string;
  width: number;
  height: number;
  quantity: number;
  sqftEach: number;
  sqft: number;
};

export type PieceGroup = { length: number; count: number; parts: string[] };
export type WindowCuts = { window: DocWindow | null; perWindow: boolean; sections: Array<{ profile: string; pieces: PieceGroup[] }> };

export type DocBar = { lengthInches: number; wasteInches: number; fromStock: boolean; note?: string; cuts: Array<{ length: number; window: number | null; part: string }> };
export type ProfileBars = { profile: string; finish: string; gauge: string; bars: DocBar[]; totalFeet: number; lengths: Array<{ feet: number; count: number }> };

/** One line of a length sale: a profile sold by length. */
export type DocLengthLine = { no: number; profile: string; detail: string; lengthInches: number; pieces: number; feet: number; rate: number; amount: number };

/** 84 → "7 ft", 90 → "7 ft 6 in". */
export const lengthLabel = (inches: number) => {
  const feet = Math.floor(inches / 12 + 1e-9);
  const rest = round2(inches - feet * 12);
  return rest ? `${feet} ft ${rest} in` : `${feet} ft`;
};

export type OrderLine = {
  profile: string; gauge: string; lengths: Array<{ feet: number; count: number }>; bars: number; totalFeet: number;
  rate: number; amount: number; inStock: number; toBuy: number; lengthMissing: boolean;
};

type Cut = { role: string; lengthInches: number; drawingIndex?: number };
type Bin = { profileName: string; lengthInches: number; remainingInches: number; stockEntryId: number | null; shortageReason?: string; thickness?: string; finish?: string; cuts: Cut[] };
type Item = { type: string; quantity: number; rate: number; value: number; thickness?: string; finish?: string; companyName?: string };

const partName = (role: string) => PROFILE_LABELS[role as keyof typeof PROFILE_LABELS] || (role === "length" ? "Piece" : role);

/** "17 ft × 1, 6 ft × 1" style summary of bar lengths. */
function lengthSummary(bars: Array<{ lengthInches: number }>) {
  const map = new Map<number, number>();
  for (const bar of bars) { const ft = round2(bar.lengthInches / 12); map.set(ft, (map.get(ft) || 0) + 1); }
  return [...map.entries()].sort((a, b) => b[0] - a[0]).map(([feet, count]) => ({ feet, count }));
}

export function buildAluminiumDoc(quotation: AluminiumQuotation | null | undefined, invoice: AluminiumInvoice | null, windowTypes: AluminiumWindowType[]) {
  const p = quotation?.payload as (AluminiumQuotation["payload"] & { windowType?: string; cuttingPlan?: Bin[] }) | undefined;
  const design = p?.design;
  const items = ((p?.items?.length ? p.items : invoice?.items || []) as Item[]);
  const plan = (p?.cuttingPlan || []) as Bin[];

  // ---- Windows -------------------------------------------------------------
  const windows: DocWindow[] = (design?.drawings || [])
    .map((d, index) => ({ d, index }))
    .filter(({ d }) => d.width > 0 && d.height > 0)
    .map(({ d, index }) => {
      const quantity = Number(d.quantity || 1);
      const sqftEach = (d.width * d.height) / 144;
      return { no: index + 1, drawing: d.drawing, layout: DRAWINGS[d.drawing] || "Window", width: d.width, height: d.height, quantity, sqftEach, sqft: sqftEach * quantity };
    });
  if (!windows.length && p?.width && p?.height && p.dimensionUnit === "in") {
    const sqftEach = (p.width * p.height) / 144;
    windows.push({ no: 1, drawing: "two-pala", layout: "Window", width: p.width, height: p.height, quantity: 1, sqftEach, sqft: sqftEach });
  }
  const totalSqft = windows.reduce((sum, w) => sum + w.sqft, 0);
  const totalWindows = windows.reduce((sum, w) => sum + w.quantity, 0);

  // Group by layout for the detailed quotation, keeping first-seen order.
  const groups: Array<{ layout: string; sqft: number; windows: DocWindow[] }> = [];
  for (const w of windows) {
    const group = groups.find((g) => g.layout === w.layout) || (groups.push({ layout: w.layout, sqft: 0, windows: [] }), groups[groups.length - 1]);
    group.windows.push(w);
    group.sqft += w.sqft;
  }

  // ---- Length sale -------------------------------------------------------------
  const lengthSale = p?.saleType === "LENGTHS";
  const lengthLines: DocLengthLine[] = (p?.lengths || []).map((line, index) => ({
    no: index + 1, profile: line.profileName, detail: [line.finish, line.thickness].filter(Boolean).join(" · "),
    lengthInches: Number(line.lengthInches), pieces: Number(line.quantity), feet: Number(line.feet), rate: Number(line.rate), amount: Number(line.value),
  }));
  const totalPieces = lengthLines.reduce((sum, line) => sum + line.pieces, 0);
  const totalLengthFeet = round2(lengthLines.reduce((sum, line) => sum + line.feet, 0));
  // One colour and gauge for the whole sale is shown once at the top.
  const only = (values: Array<string | undefined>) => { const set = [...new Set(values.filter(Boolean))]; return set.length === 1 ? set[0] as string : ""; };

  // ---- Specification ---------------------------------------------------------
  const companyName = items.find((i) => i.companyName)?.companyName || "";
  const glass = [design?.glassColor, design?.glassGauge].filter(Boolean).join(" ");
  const glass2 = [design?.glass2Color, design?.glass2Gauge].filter(Boolean).join(" ");
  const spec = {
    company: companyName,
    colour: design?.aluminiumColor || (lengthSale ? only((p?.lengths || []).map((line) => line.finish)) : ""),
    code: design?.colorCode || "",
    gauge: design?.aluminiumGauge || (lengthSale ? only((p?.lengths || []).map((line) => line.thickness)) : ""),
    glass,
    glass2: glass2 && glass2 !== glass ? glass2 : "",
    jali: Boolean(design?.withJali),
  };

  // ---- Money ------------------------------------------------------------------
  const materialMap = new Map<string, { profile: string; detail: string; feet: number; rate: number; value: number }>();
  for (const item of items) {
    const detail = [item.finish, item.thickness].filter(Boolean).join(" · ");
    const key = `${item.type}|${detail}|${item.rate}`;
    const row = materialMap.get(key) || { profile: item.type, detail, feet: 0, rate: Number(item.rate || 0), value: 0 };
    row.feet += Number(item.quantity || 0);
    row.value += Number(item.value || Number(item.quantity || 0) * Number(item.rate || 0));
    materialMap.set(key, row);
  }
  const materials = [...materialMap.values()].sort((a, b) => a.profile.localeCompare(b.profile, undefined, { numeric: true }));
  const subtotal = Number(p?.subtotal ?? materials.reduce((sum, m) => sum + m.value, 0));
  const discount = Number(invoice?.discount ?? p?.discount ?? 0);
  // Printed beside the discount, e.g. "Discount (10% on aluminium)". Older quotations have none.
  const discountPercent = discount > 0 ? Number(p?.discountPercent ?? 0) : 0;
  const carriage = Number(invoice?.carriage ?? p?.carriage ?? 0);
  // Extra charges: from the bill once confirmed, otherwise the quotation.
  const hardware = Number(invoice?.hardware ?? p?.hardware ?? 0);
  const labour = Number(invoice?.labour ?? p?.labour ?? 0);
  const glassCharge = Number(invoice?.glassCharge ?? p?.glassCharge ?? 0);
  const glassRate = Number(p?.glassRate ?? 0);
  const rent = Number(invoice?.rent ?? p?.rent ?? 0);
  const total = Number(invoice?.billValue ?? p?.billValue ?? subtotal + hardware + labour + glassCharge + rent + carriage - discount);
  const ratePerSqft = totalSqft > 0 ? total / totalSqft : 0;

  // ---- Cutting sheet: pieces per window ---------------------------------------
  const byWindow = new Map<number, Map<string, Map<number, { count: number; parts: Set<string> }>>>();
  for (const bin of plan) {
    for (const cut of bin.cuts || []) {
      const index = typeof cut.drawingIndex === "number" ? cut.drawingIndex : -1;
      const profiles = byWindow.get(index) || new Map();
      const lengths = profiles.get(bin.profileName) || new Map();
      const length = round2(Number(cut.lengthInches));
      const piece = lengths.get(length) || { count: 0, parts: new Set<string>() };
      piece.count += 1;
      piece.parts.add(partName(cut.role));
      lengths.set(length, piece);
      profiles.set(bin.profileName, lengths);
      byWindow.set(index, profiles);
    }
  }
  const windowCuts: WindowCuts[] = [...byWindow.entries()].sort((a, b) => a[0] - b[0]).map(([index, profiles]) => {
    const window = windows.find((w) => w.no === index + 1) || null;
    const qty = window?.quantity || 1;
    // Every piece count is pieces-per-window × quantity, so show one window's set.
    const perWindow = qty > 1 && [...profiles.values()].every((lengths) => [...lengths.values()].every((piece) => piece.count % qty === 0));
    return {
      window,
      perWindow,
      sections: [...profiles.entries()].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })).map(([profile, lengths]) => ({
        profile,
        pieces: [...lengths.entries()].sort((a, b) => b[0] - a[0]).map(([length, piece]) => ({ length, count: perWindow ? piece.count / qty : piece.count, parts: [...piece.parts] })),
      })),
    };
  });

  // ---- Bar plan and order -----------------------------------------------------------
  const profileMap = new Map<string, ProfileBars>();
  for (const bin of plan) {
    const row = profileMap.get(bin.profileName) || { profile: bin.profileName, finish: bin.finish || spec.colour, gauge: bin.thickness || spec.gauge, bars: [], totalFeet: 0, lengths: [] };
    row.bars.push({
      lengthInches: Number(bin.lengthInches),
      wasteInches: Number(bin.remainingInches || 0),
      fromStock: Boolean(bin.stockEntryId),
      note: bin.shortageReason,
      cuts: [...(bin.cuts || [])].sort((a, b) => b.lengthInches - a.lengthInches)
        .map((cut) => ({ length: round2(Number(cut.lengthInches)), window: typeof cut.drawingIndex === "number" ? cut.drawingIndex + 1 : null, part: partName(cut.role) })),
    });
    profileMap.set(bin.profileName, row);
  }
  const profileBars = [...profileMap.values()].sort((a, b) => a.profile.localeCompare(b.profile, undefined, { numeric: true }));
  for (const row of profileBars) {
    row.bars.sort((a, b) => b.lengthInches - a.lengthInches);
    row.totalFeet = round2(row.bars.reduce((sum, bar) => sum + bar.lengthInches, 0) / 12);
    row.lengths = lengthSummary(row.bars);
  }

  const order: OrderLine[] = profileBars.map((row) => {
    // A length sale may have a changed customer rate; the order is bought at the company's rate.
    const companyRate = lengthSale ? p?.lengths?.find((line) => line.profileName === row.profile)?.companyRate : undefined;
    const rate = Number(companyRate ?? items.find((item) => item.type === row.profile)?.rate ?? 0);
    return {
      profile: row.profile, gauge: row.gauge, lengths: row.lengths, bars: row.bars.length, totalFeet: row.totalFeet,
      rate, amount: round2(row.totalFeet * rate),
      inStock: row.bars.filter((bar) => bar.fromStock).length,
      toBuy: row.bars.filter((bar) => !bar.fromStock).length,
      // Without a bar length the plan buys exactly the cut, which is not a real bar size.
      lengthMissing: row.bars.some((bar) => !bar.fromStock && /bar length is not set/i.test(bar.note || "")),
    };
  });

  return {
    customer: {
      name: invoice?.customerName || p?.customerName || "—",
      phone: invoice?.customerPhone || p?.customerPhone || "",
      address: invoice?.customerAddress || p?.customerAddress || "",
    },
    windowType: p?.windowType || windowTypes.find((t) => t.id === p?.windowTypeId)?.name || "",
    windows, groups, totalSqft, totalWindows,
    spec, materials, subtotal, discount, discountPercent, carriage, hardware, labour, glassCharge, glassRate, rent, total, ratePerSqft,
    windowCuts, profileBars, order,
    lengthSale, lengthLines, totalPieces, totalLengthFeet,
    hasDesign: Boolean(design),
    hasPlan: plan.length > 0,
  };
}

export type AluminiumDoc = ReturnType<typeof buildAluminiumDoc>;
