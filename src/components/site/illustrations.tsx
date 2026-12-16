"use client";

import React, { useId } from "react";

// Hand-drawn style illustrations of the shop's work (aluminium frames and
// glass), in the logo navy. Drawn as SVG so they stay sharp on every screen.
// Replace any of them with real photos of finished work when available.

const FRAME = "#0B4F8A"; // aluminium frame (brand navy)
const FRAME_DARK = "#064274"; // logo navy
const FRAME_LIGHT = "#9DBCE0";

/** Glass gradient + reflection, unique per drawing. */
function GlassDefs({ id, tint = "clear" }: { id: string; tint?: "clear" | "green" | "frosted" | "blue" }) {
  const stops = {
    clear: ["#EAF3FC", "#C9DEF3"],
    blue: ["#D7E8F8", "#9DC1E6"],
    green: ["#D9F2EA", "#8FD3BE"],
    frosted: ["#F4F6F8", "#E1E6EC"],
  }[tint];
  return (
    <defs>
      <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={stops[0]} />
        <stop offset="1" stopColor={stops[1]} />
      </linearGradient>
    </defs>
  );
}

/** Two diagonal light streaks across a pane. */
function Reflection({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g opacity="0.75">
      <path d={`M${x + w * 0.18} ${y + h} L${x + w * 0.62} ${y} L${x + w * 0.74} ${y} L${x + w * 0.3} ${y + h} Z`} fill="#ffffff" opacity="0.55" />
      <path d={`M${x + w * 0.4} ${y + h} L${x + w * 0.84} ${y} L${x + w * 0.88} ${y} L${x + w * 0.44} ${y + h} Z`} fill="#ffffff" opacity="0.45" />
    </g>
  );
}

function Pane({ id, x, y, w, h, stroke = 6, reflect = true }: { id: string; x: number; y: number; w: number; h: number; stroke?: number; reflect?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-glass)`} />
      {reflect && <Reflection x={x} y={y} w={w} h={h} />}
      <rect x={x} y={y} width={w} height={h} fill="none" stroke={FRAME} strokeWidth={stroke} />
    </g>
  );
}

/** Home page hero: a glass-and-aluminium building front with a sliding window. */
export function HeroArt({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 560 470" className={className} role="img" aria-label="Glass and aluminium building front">
      <GlassDefs id={id} tint="blue" />
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E6EEF7" />
          <stop offset="1" stopColor="#F7FAFD" />
        </linearGradient>
        <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#F2F4F7" />
          <stop offset="1" stopColor="#E4E7EC" />
        </linearGradient>
      </defs>
      <circle cx="300" cy="215" r="205" fill={`url(#${id}-sky)`} />
      {/* Tower with curtain-wall glass */}
      <rect x="170" y="38" width="250" height="372" rx="4" fill={FRAME_DARK} />
      {Array.from({ length: 6 }).map((_, row) =>
        Array.from({ length: 4 }).map((__, col) => (
          <Pane key={`${row}-${col}`} id={id} x={182 + col * 58} y={50 + row * 50} w={52} h={42} stroke={3} reflect={(row + col) % 2 === 0} />
        )),
      )}
      {/* Low block with the sliding window and door */}
      <rect x="70" y="300" width="420" height="120" rx="4" fill={`url(#${id}-wall)`} stroke="#D0D5DD" />
      {/* Two-pala sliding window */}
      <rect x="96" y="322" width="170" height="74" fill="#ffffff" stroke={FRAME} strokeWidth="7" />
      <Pane id={id} x={104} y={329} w={80} h={60} stroke={4} />
      <Pane id={id} x={178} y={329} w={80} h={60} stroke={4} />
      <path d="M126 359h28m-6-6 6 6-6 6M236 359h-28m6-6-6 6 6 6" stroke={FRAME} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* Aluminium door */}
      <rect x="300" y="318" width="74" height="102" fill="#ffffff" stroke={FRAME} strokeWidth="7" />
      <Pane id={id} x={308} y={326} w={58} h={60} stroke={3} />
      <rect x="358" y="392" width="5" height="18" rx="2" fill={FRAME} />
      {/* Fixed glass panel */}
      <rect x="396" y="322" width="72" height="74" fill="#ffffff" stroke={FRAME} strokeWidth="7" />
      <Pane id={id} x={403} y={329} w={58} h={60} stroke={3} />
      {/* Ground */}
      <rect x="40" y="420" width="480" height="8" rx="4" fill="#D0D5DD" />
      {/* Measuring tape tag */}
      <g transform="translate(400 70)">
        <rect width="128" height="58" rx="12" fill="#ffffff" stroke="#E4E7EC" />
        <text x="16" y="25" fontSize="12" fill="#667085" fontFamily="inherit">Window size</text>
        <text x="16" y="45" fontSize="17" fontWeight="700" fill={FRAME_DARK} fontFamily="inherit">48″ × 48″</text>
      </g>
    </svg>
  );
}

/** Two-pala sliding window. */
export function SlidingWindowArt({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 240 170" className={className} role="img" aria-label="Aluminium sliding window">
      <GlassDefs id={id} tint="blue" />
      <rect x="20" y="18" width="200" height="134" rx="3" fill="#ffffff" stroke={FRAME} strokeWidth="10" />
      <Pane id={id} x={32} y={30} w={96} h={110} stroke={6} />
      <Pane id={id} x={112} y={30} w={96} h={110} stroke={6} />
      <rect x="118" y="74" width="5" height="24" rx="2" fill={FRAME_DARK} />
      <path d="M58 85h34m-8-8 8 8-8 8M182 85h-34m8-8-8 8 8 8" stroke={FRAME_DARK} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Aluminium door with a glass panel. */
export function DoorArt({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 240 170" className={className} role="img" aria-label="Aluminium door">
      <GlassDefs id={id} tint="frosted" />
      <rect x="80" y="10" width="80" height="152" fill="#ffffff" stroke={FRAME} strokeWidth="9" />
      <Pane id={id} x={90} y={20} w={60} h={80} stroke={5} />
      <rect x="90" y="110" width="60" height="44" fill="#E6EEF7" stroke={FRAME} strokeWidth="4" />
      <rect x="144" y="96" width="6" height="26" rx="3" fill={FRAME_DARK} />
      <rect x="40" y="160" width="160" height="5" rx="2.5" fill="#D0D5DD" />
    </svg>
  );
}

/** Glass sheets in different tints, leaning on a stand. */
export function GlassSheetsArt({ className = "" }: { className?: string }) {
  const ids = [useId(), useId(), useId()].map((v) => v.replace(/:/g, ""));
  const tints = ["clear", "green", "frosted"] as const;
  return (
    <svg viewBox="0 0 240 170" className={className} role="img" aria-label="Glass sheets">
      {ids.map((id, i) => <GlassDefs key={id} id={id} tint={tints[i]} />)}
      {ids.map((id, i) => (
        <g key={id} transform={`translate(${36 + i * 52} ${22 + i * 8}) skewX(-8)`}>
          <rect width="96" height={120 - i * 8} fill={`url(#${id}-glass)`} stroke={i === 1 ? "#3FA58A" : FRAME_LIGHT} strokeWidth="3" />
          <Reflection x={0} y={0} w={96} h={120 - i * 8} />
        </g>
      ))}
      <rect x="22" y="150" width="200" height="8" rx="4" fill={FRAME} />
    </svg>
  );
}

/** Shop front with large glass panels. */
export function ShopFrontArt({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 240 170" className={className} role="img" aria-label="Glass shop front">
      <GlassDefs id={id} tint="blue" />
      <rect x="14" y="14" width="212" height="26" rx="3" fill={FRAME_DARK} />
      <rect x="26" y="22" width="80" height="10" rx="5" fill="#ffffff" opacity="0.85" />
      <path d="M14 40h212l-10 14H24Z" fill="#E6EEF7" />
      <rect x="20" y="54" width="200" height="104" fill="#ffffff" stroke={FRAME} strokeWidth="7" />
      <Pane id={id} x={26} y={60} w={58} h={92} stroke={4} />
      <Pane id={id} x={84} y={60} w={72} h={92} stroke={4} />
      <Pane id={id} x={156} y={60} w={58} h={92} stroke={4} />
      <rect x="114" y="100" width="4" height="22" rx="2" fill={FRAME_DARK} />
      <rect x="122" y="100" width="4" height="22" rx="2" fill={FRAME_DARK} />
    </svg>
  );
}

/** Window with jali (mosquito net). */
export function JaliArt({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 240 170" className={className} role="img" aria-label="Window with jali net">
      <GlassDefs id={id} tint="clear" />
      <defs>
        <pattern id={`${id}-mesh`} width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M0 0h6M0 0v6" stroke="#667085" strokeWidth="0.8" />
        </pattern>
      </defs>
      <rect x="20" y="18" width="200" height="134" fill="#ffffff" stroke={FRAME} strokeWidth="10" />
      <Pane id={id} x={32} y={30} w={96} h={110} stroke={6} />
      <rect x="112" y="30" width="96" height="110" fill="#F2F4F7" />
      <rect x="112" y="30" width="96" height="110" fill={`url(#${id}-mesh)`} opacity="0.7" />
      <rect x="112" y="30" width="96" height="110" fill="none" stroke={FRAME} strokeWidth="6" />
    </svg>
  );
}

/** Glass partition / office cabin. */
export function PartitionArt({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 240 170" className={className} role="img" aria-label="Glass partition">
      <GlassDefs id={id} tint="frosted" />
      <path d="M30 150 L60 30 H220 V150 Z" fill="#F7FAFD" />
      {[0, 1, 2].map((i) => <Pane key={i} id={id} x={60 + i * 53} y={30} w={53} h={120} stroke={5} />)}
      <rect x="60" y="80" width="159" height="10" fill="#ffffff" opacity="0.7" />
      <rect x="20" y="150" width="210" height="6" rx="3" fill="#D0D5DD" />
    </svg>
  );
}
