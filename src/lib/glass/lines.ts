import type { GlassRate } from "@/lib/api/glassRates";

/**
 * Glass bill lines, shared by the invoice and estimate forms.
 *
 * Inputs are kept as text, so typing never fights a "0" already in the box.
 * Sq ft comes from the standard (market) size when there is one, else the
 * actual size. A polished line adds sq ft × polish rate to its amount.
 */

export const GLASS_TYPES = ["CLEAR", "COLORED", "MIRROR"] as const;

const BASE_THICKNESS: Record<string, string[]> = {
  CLEAR: ["3", "4", "5", "6", "8", "12"],
  COLORED: ["3", "4", "5", "6", "8", "12"],
  MIRROR: ["3", "4", "5", "6"],
};

const BASE_SHADES: Record<string, string[]> = {
  CLEAR: ["CLEAR"],
  COLORED: ["GREEN REFLECTIVE", "BROWN REFLECTIVE", "BLUE REFLECTIVE", "GREY REFLECTIVE", "GREY SIMPLE", "BROWN SIMPLE", "BLUE SIMPLE", "GREEN SIMPLE"],
  MIRROR: ["MIRROR"],
};

export const DEFAULT_TERMS = `Terms & Conditions:
1. Goods once sold will not be returned.
2. Please check size and quality at delivery time.
3. Payment must be cleared as per commitment.
4. Breakage after delivery is customer responsibility.`;

const MARKET_SIZE_STEPS = [6, 9, 12, 15, 18, 21, 24, 28, 30, 33, 36, 42, 45, 48, 54, 60, 66, 72, 78, 84, 90, 96, 102, 108, 114, 120, 126, 132, 138, 144];

export interface GlassLine {
  SerialNum: string;
  glassType: string;
  glassThickness: string;
  glassShade: string;
  width: string;
  height: string;
  qtyPcs: string;
  rate: string;
  SWidth: string;
  SHeight: string;
  /** Std W / Std H typed by hand instead of the market size. */
  isStdManual: boolean;
  polish: boolean;
  polishRate: string;
  // Worked out by recalcLine:
  itemName: string;
  standardSize: string;
  totalSqft: number;
  glassValue: number;
  polishValue: number;
  value: number;
}

/** The glass choices: the built-in list plus everything in the rate list. */
export interface GlassCatalog {
  thicknessFor: (glassType: string) => string[];
  shadesFor: (glassType: string) => string[];
  find: (glassType: string, thickness: string, shade: string) => GlassRate | undefined;
}

const byNumber = (a: string, b: string) => Number(a) - Number(b) || a.localeCompare(b);

export function buildCatalog(rates: GlassRate[] = []): GlassCatalog {
  const thickness = new Map<string, Set<string>>();
  const shades = new Map<string, Set<string>>();
  for (const type of GLASS_TYPES) {
    thickness.set(type, new Set(BASE_THICKNESS[type]));
    shades.set(type, new Set(BASE_SHADES[type]));
  }
  const index = new Map<string, GlassRate>();
  for (const rate of rates) {
    const type = String(rate.glassType).toUpperCase();
    if (!thickness.has(type)) continue;
    thickness.get(type)!.add(String(rate.thickness));
    shades.get(type)!.add(String(rate.shade));
    index.set(`${type}|${rate.thickness}|${rate.shade}`, rate);
  }
  return {
    thicknessFor: (glassType) => Array.from(thickness.get(glassType) ?? thickness.get("CLEAR")!).sort(byNumber),
    shadesFor: (glassType) => {
      const list = Array.from(shades.get(glassType) ?? shades.get("CLEAR")!);
      const base = BASE_SHADES[glassType] ?? [];
      // Built-in colours first, in their usual order, then added ones A–Z.
      return [...base.filter((s) => list.includes(s)), ...list.filter((s) => !base.includes(s)).sort()];
    },
    find: (glassType, thick, shade) => index.get(`${glassType}|${thick}|${shade}`),
  };
}

/** Number typed in a box: digits and one dot. Whole numbers for pieces. */
export function cleanNumber(value: string, decimals = true) {
  const raw = String(value ?? "").replace(decimals ? /[^0-9.]/g : /[^0-9]/g, "");
  if (!decimals) return raw;
  const dot = raw.indexOf(".");
  return dot === -1 ? raw : raw.slice(0, dot + 1) + raw.slice(dot + 1).replace(/\./g, "");
}

export const toNumber = (value: unknown) => {
  const n = parseFloat(String(value ?? ""));
  return Number.isFinite(n) ? n : 0;
};

const round2 = (value: number) => Number(value.toFixed(2));
const text = (value: unknown) => (value === null || value === undefined || Number(value) === 0 ? "" : String(value));

const sizeLimits = (thickness: string) => (String(thickness) === "3" ? { maxWidth: 78, maxHeight: 96 } : { maxWidth: 144, maxHeight: 144 });

const marketSize = (actual: number, max: number) => {
  if (!actual || actual > max) return null;
  return MARKET_SIZE_STEPS.find((size) => actual <= size && size <= max) ?? null;
};

export function itemNameFor(thickness: string, glassType: string, shade: string) {
  if (glassType === "CLEAR") return `${thickness}mm CLEAR`;
  if (glassType === "MIRROR" && (!shade || shade === "MIRROR")) return `${thickness}mm MIRROR`;
  return `${thickness}mm ${shade}`;
}

export function recalcLine(line: GlassLine, catalog: GlassCatalog): GlassLine {
  const glassType = GLASS_TYPES.includes(line.glassType as any) ? line.glassType : "CLEAR";
  const thicknessOptions = catalog.thicknessFor(glassType);
  const glassThickness = thicknessOptions.includes(String(line.glassThickness)) ? String(line.glassThickness) : thicknessOptions.includes("5") ? "5" : thicknessOptions[0];
  const shadeOptions = catalog.shadesFor(glassType);
  const glassShade = shadeOptions.includes(String(line.glassShade)) ? String(line.glassShade) : shadeOptions[0];

  const width = toNumber(line.width);
  const height = toNumber(line.height);
  const qty = Math.round(toNumber(line.qtyPcs));
  const rate = toNumber(line.rate);
  const limits = sizeLimits(glassThickness);
  const autoW = marketSize(width, limits.maxWidth);
  const autoH = marketSize(height, limits.maxHeight);
  const stdW = line.isStdManual ? toNumber(line.SWidth) : autoW || 0;
  const stdH = line.isStdManual ? toNumber(line.SHeight) : autoH || 0;
  const calcW = stdW || width;
  const calcH = stdH || height;
  const sqft = ((calcW * calcH) / 144) * qty;
  const totalSqft = round2(sqft);
  const polishRate = line.polish ? toNumber(line.polishRate) : 0;
  const glassValue = round2(sqft * rate);
  const polishValue = round2(sqft * polishRate);

  return {
    ...line,
    glassType,
    glassThickness,
    glassShade,
    SWidth: line.isStdManual ? line.SWidth : text(autoW),
    SHeight: line.isStdManual ? line.SHeight : text(autoH),
    itemName: itemNameFor(glassThickness, glassType, glassShade),
    standardSize: stdW && stdH ? `${stdW}" x ${stdH}"` : width && height ? "Oversize" : "—",
    totalSqft,
    glassValue,
    polishValue,
    value: round2(sqft * rate + sqft * polishRate),
  };
}

/**
 * Takes the glass rate and polish rate from the rate list when the list has
 * this glass (a rate not filled in there leaves the box empty, so it is not
 * billed at another glass's rate). Glass not in the list keeps what was typed.
 */
export function applyListRate(line: GlassLine, catalog: GlassCatalog): GlassLine {
  const match = catalog.find(line.glassType, line.glassThickness, line.glassShade);
  if (!match) return line;
  return {
    ...line,
    rate: match.rate > 0 ? String(match.rate) : "",
    polishRate: match.polishRate > 0 ? String(match.polishRate) : "",
  };
}

const blank = (): GlassLine => ({
  SerialNum: "1",
  glassType: "CLEAR",
  glassThickness: "5",
  glassShade: "CLEAR",
  width: "",
  height: "",
  qtyPcs: "1",
  rate: "",
  SWidth: "",
  SHeight: "",
  isStdManual: false,
  polish: false,
  polishRate: "",
  itemName: "5mm CLEAR",
  standardSize: "—",
  totalSqft: 0,
  glassValue: 0,
  polishValue: 0,
  value: 0,
});

export function firstLine(catalog: GlassCatalog): GlassLine {
  return recalcLine(applyListRate(blank(), catalog), catalog);
}

const nextSerial = (serial: string) => {
  const match = String(serial || "").trim().match(/^(.*?)(\d+)$/);
  return match ? `${match[1] || ""}${Number(match[2]) + 1}` : "1";
};

/** A new line under `above`: same glass, rate and polish; new size. */
export function lineAfter(above: GlassLine | undefined, catalog: GlassCatalog): GlassLine {
  if (!above) return firstLine(catalog);
  return recalcLine(
    {
      ...blank(),
      SerialNum: nextSerial(above.SerialNum),
      glassType: above.glassType,
      glassThickness: above.glassThickness,
      glassShade: above.glassShade,
      rate: above.rate,
      polish: above.polish,
      polishRate: above.polishRate,
    },
    catalog,
  );
}

/** A saved invoice or estimate line, ready to edit. */
export function lineFromSaved(item: any, catalog: GlassCatalog): GlassLine {
  const glassType = String(item?.glassType || "CLEAR");
  const glassThickness = String(item?.glassThickness || "5");
  const width = toNumber(item?.width);
  const height = toNumber(item?.height);
  const limits = sizeLimits(glassThickness);
  const autoW = marketSize(width, limits.maxWidth) || width;
  const autoH = marketSize(height, limits.maxHeight) || height;
  const savedW = toNumber(item?.SWidth) || width;
  const savedH = toNumber(item?.SHeight) || height;
  // Std size typed by hand only when it differs from the market size.
  const isStdManual = savedW !== autoW || savedH !== autoH;
  return recalcLine(
    {
      ...blank(),
      SerialNum: String(item?.SerialNum || ""),
      glassType,
      glassThickness,
      glassShade: String(item?.glassShade || (glassType === "COLORED" ? "" : glassType)),
      width: text(width),
      height: text(height),
      qtyPcs: text(item?.qtyPcs) || "1",
      rate: text(item?.rate),
      SWidth: isStdManual ? text(item?.SWidth) : "",
      SHeight: isStdManual ? text(item?.SHeight) : "",
      isStdManual,
      polish: Boolean(item?.polish),
      polishRate: text(item?.polishRate),
    },
    catalog,
  );
}

/** What the server takes for one line (it prices the line again itself). */
export function linePayload(line: GlassLine) {
  return {
    SerialNum: String(line.SerialNum || "").trim(),
    itemName: line.itemName,
    glassThickness: line.glassThickness,
    glassType: line.glassType,
    glassShade: line.glassShade,
    standardSize: line.standardSize,
    width: toNumber(line.width),
    height: toNumber(line.height),
    SWidth: toNumber(line.SWidth) || undefined,
    SHeight: toNumber(line.SHeight) || undefined,
    qtyPcs: Math.round(toNumber(line.qtyPcs)),
    rate: toNumber(line.rate),
    totalSqft: line.totalSqft,
    value: line.value,
    polish: line.polish,
    polishRate: line.polish ? toNumber(line.polishRate) : 0,
  };
}

/** Asks before saving lines with no rate (Rs 0): almost always a rate not filled in. */
export function confirmMissingRates(lines: GlassLine[]) {
  const missing = lines.map((l, i) => (toNumber(l.rate) > 0 ? null : l.SerialNum || String(i + 1))).filter(Boolean);
  if (!missing.length || typeof window === "undefined") return true;
  return window.confirm(`Line ${missing.join(", ")} has no rate (Rs. 0). Save anyway?`);
}

/** A line the user left empty (no size) is not saved. */
export const isFilled = (line: GlassLine) => toNumber(line.width) > 0 && toNumber(line.height) > 0;

export function linesTotals(lines: GlassLine[]) {
  return {
    pieces: lines.reduce((acc, l) => acc + Math.round(toNumber(l.qtyPcs)), 0),
    sqft: round2(lines.reduce((acc, l) => acc + l.totalSqft, 0)),
    polishSqft: round2(lines.reduce((acc, l) => acc + (l.polish ? l.totalSqft : 0), 0)),
    polishValue: round2(lines.reduce((acc, l) => acc + l.polishValue, 0)),
    subTotal: round2(lines.reduce((acc, l) => acc + l.value, 0)),
  };
}

/** Enter in a text box of the bill form must not save the bill. */
export function stopEnterSubmit(event: React.KeyboardEvent<HTMLFormElement>) {
  const target = event.target as HTMLElement;
  if (event.key === "Enter" && target.tagName === "INPUT" && (target as HTMLInputElement).type !== "submit") {
    event.preventDefault();
  }
}
