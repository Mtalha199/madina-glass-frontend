import React from "react";
import type { DrawingCode } from "./WindowDesignFields";

// Front view of a window or door, drawn to the real width : height ratio,
// with dimension lines. Colours are plain hex (no currentColor, gradients or
// CSS variables) so the PDF export and printing draw it exactly.

const FRAME = "#374151";
const FRAME_FILL = "#e5e7eb";
const SASH_FILL = "#f3f4f6";
const GLASS = "#dbeafe";
const GLASS_EDGE = "#93c5fd";
const SHINE = "#ffffff";
const ARROW = "#2563eb";
const DIM = "#6b7280";

const fmt = (value: number) => `${Number(Number(value || 0).toFixed(2))}″`;

function Glass({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  // Two diagonal highlights so it reads as glass.
  const s = Math.min(w, h);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={GLASS} stroke={GLASS_EDGE} strokeWidth={0.8} />
      <path d={`M${x + w * 0.18} ${y + h * 0.42} L${x + w * 0.18 + s * 0.28} ${y + h * 0.42 - s * 0.28}`} stroke={SHINE} strokeWidth={Math.max(1.5, s * 0.025)} strokeLinecap="round" />
      <path d={`M${x + w * 0.18} ${y + h * 0.58} L${x + w * 0.18 + s * 0.42} ${y + h * 0.58 - s * 0.42}`} stroke={SHINE} strokeWidth={Math.max(1, s * 0.015)} strokeLinecap="round" />
    </g>
  );
}

function Arrow({ x1, x2, y, size }: { x1: number; x2: number; y: number; size: number }) {
  const dir = x2 > x1 ? 1 : -1;
  return (
    <g stroke={ARROW} strokeWidth={Math.max(1.2, size * 0.14)} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${x1} ${y} H${x2}`} />
      <path d={`M${x2 - dir * size} ${y - size * 0.7} L${x2} ${y} L${x2 - dir * size} ${y + size * 0.7}`} />
    </g>
  );
}

/** A sliding sash: frame plus glass. */
function Sash({ x, y, w, h, t }: { x: number; y: number; w: number; h: number; t: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={SASH_FILL} stroke={FRAME} strokeWidth={1.2} />
      <Glass x={x + t} y={y + t} w={Math.max(1, w - 2 * t)} h={Math.max(1, h - 2 * t)} />
      <rect x={x + t} y={y + t} width={Math.max(1, w - 2 * t)} height={Math.max(1, h - 2 * t)} fill="none" stroke={FRAME} strokeWidth={0.8} />
    </g>
  );
}

export default function WindowElevation({ drawing, width, height, maxWidth = 300, maxHeight = 200, dimensions = true }: {
  drawing: DrawingCode;
  width: number;
  height: number;
  /** Largest drawing size in px, not counting the dimension lines. */
  maxWidth?: number;
  maxHeight?: number;
  dimensions?: boolean;
}) {
  const safeW = width > 0 ? width : 1;
  const safeH = height > 0 ? height : 1;
  const aspect = safeW / safeH;
  let w = maxWidth;
  let h = w / aspect;
  if (h > maxHeight) { h = maxHeight; w = h * aspect; }
  // Very narrow or very flat openings still need to be readable.
  w = Math.max(w, 36);
  h = Math.max(h, 36);

  const pad = dimensions ? 26 : 3;
  const x0 = pad;
  const y0 = pad;
  const vbW = w + pad + 4;
  const vbH = h + pad + 4;
  const t = Math.max(4, Math.min(w, h) * 0.055); // outer frame
  const st = Math.max(3, Math.min(w, h) * 0.045); // sash frame
  const ox = x0 + t, oy = y0 + t, ow = w - 2 * t, oh = h - 2 * t;
  const arrow = Math.max(5, Math.min(ow, oh) * 0.07);

  let inside: React.ReactNode;
  if (drawing === "two-pala") {
    const sw = ow / 2 + st * 0.6; // sashes overlap at the meeting rail
    inside = (
      <>
        <Sash x={ox + ow - sw} y={oy} w={sw} h={oh} t={st} />
        <Sash x={ox} y={oy} w={sw} h={oh} t={st} />
        <Arrow x1={ox + sw * 0.18} x2={ox + sw * 0.72} y={oy + oh * 0.72} size={arrow} />
        <Arrow x1={ox + ow - sw * 0.18} x2={ox + ow - sw * 0.72} y={oy + oh * 0.72} size={arrow} />
      </>
    );
  } else if (drawing === "door") {
    const glassH = oh * 0.58;
    inside = (
      <>
        <rect x={ox} y={oy} width={ow} height={oh} fill={SASH_FILL} stroke={FRAME} strokeWidth={1.2} />
        <Glass x={ox + st} y={oy + st} w={ow - 2 * st} h={glassH - st} />
        <rect x={ox + st} y={oy + glassH + st * 0.6} width={ow - 2 * st} height={oh - glassH - st * 1.6} fill={FRAME_FILL} stroke={FRAME} strokeWidth={0.8} />
        {/* Swing lines from the hinge side, and the handle */}
        <path d={`M${ox + ow} ${oy} L${ox} ${oy + oh / 2} L${ox + ow} ${oy + oh}`} fill="none" stroke={DIM} strokeWidth={0.8} strokeDasharray="4 3" />
        <rect x={ox + ow - st * 2.6} y={oy + oh * 0.52} width={st * 0.9} height={oh * 0.12} rx={st * 0.4} fill={FRAME} />
      </>
    );
  } else {
    inside = (
      <>
        <Glass x={ox + st * 0.4} y={oy + st * 0.4} w={ow - st * 0.8} h={oh - st * 0.8} />
        <rect x={ox + st * 0.4} y={oy + st * 0.4} width={ow - st * 0.8} height={oh - st * 0.8} fill="none" stroke={FRAME} strokeWidth={0.8} />
      </>
    );
  }

  return (
    <svg viewBox={`0 0 ${vbW} ${vbH}`} width={vbW} height={vbH} style={{ maxWidth: "100%", height: "auto", display: "block" }} role="img"
      aria-label={`${drawing} ${fmt(width)} by ${fmt(height)}`} fontFamily="Arial, Helvetica, sans-serif">
      {/* Outer frame */}
      <rect x={x0} y={y0} width={w} height={h} fill={FRAME_FILL} stroke={FRAME} strokeWidth={1.6} />
      <rect x={ox} y={oy} width={ow} height={oh} fill="#ffffff" stroke={FRAME} strokeWidth={1} />
      {/* Mitred corners */}
      <g stroke={FRAME} strokeWidth={0.8}>
        <path d={`M${x0} ${y0} L${ox} ${oy} M${x0 + w} ${y0} L${ox + ow} ${oy} M${x0} ${y0 + h} L${ox} ${oy + oh} M${x0 + w} ${y0 + h} L${ox + ow} ${oy + oh}`} />
      </g>
      {inside}

      {dimensions && (
        <g stroke={DIM} strokeWidth={0.9} fill={DIM}>
          {/* Width, above */}
          <path d={`M${x0} ${pad - 12} V${pad - 4} M${x0 + w} ${pad - 12} V${pad - 4} M${x0} ${pad - 8} H${x0 + w}`} fill="none" />
          <path d={`M${x0} ${pad - 8} l5 -2.5 v5 Z M${x0 + w} ${pad - 8} l-5 -2.5 v5 Z`} stroke="none" />
          <rect x={x0 + w / 2 - 22} y={pad - 15} width={44} height={13} fill="#ffffff" stroke="none" />
          <text x={x0 + w / 2} y={pad - 5} textAnchor="middle" fontSize={11} fontWeight={700} fill="#111827" stroke="none">{fmt(width)}</text>
          {/* Height, left */}
          <path d={`M${pad - 12} ${y0} H${pad - 4} M${pad - 12} ${y0 + h} H${pad - 4} M${pad - 8} ${y0} V${y0 + h}`} fill="none" />
          <path d={`M${pad - 8} ${y0} l-2.5 5 h5 Z M${pad - 8} ${y0 + h} l-2.5 -5 h5 Z`} stroke="none" />
          <rect x={pad - 15} y={y0 + h / 2 - 22} width={13} height={44} fill="#ffffff" stroke="none" />
          <text x={pad - 5} y={y0 + h / 2} textAnchor="middle" fontSize={11} fontWeight={700} fill="#111827" stroke="none" transform={`rotate(-90 ${pad - 5} ${y0 + h / 2})`}>{fmt(height)}</text>
        </g>
      )}
    </svg>
  );
}
