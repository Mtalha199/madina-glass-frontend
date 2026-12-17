"use client";

import { ReactNode, useEffect, useId, useState } from 'react';
import { aluminiumApi, AluminiumCompany, AluminiumCompanyItem, AluminiumWindowType, GLASS_COLORS, GLASS_GAUGES, ProfileRole } from '@/lib/api/aluminium';
import Input from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import { getOuterAdjustment, getQuotationRules } from '@/lib/aluminium-cutting-rules';
import { isOuterBottomCode, profileCode, profileNameOptions } from '@/lib/aluminium-profile-selection';

export const PROFILE_LABELS: Record<ProfileRole, string> = { outerLeft: 'Outer Left', outerRight: 'Outer Right', outerTop: 'Outer Top', outerBottom: 'Outer Bottom', outerWidth: 'Outer Width (legacy)', outerHeight: 'Outer Height (legacy)', palaTop: 'Pala Top', palaLeft: 'Pala Left', palaRight: 'Pala Right', palaBottom: 'Pala Bottom', pala23: 'Pala 23', pala28: 'Pala 28', divider: 'Divider', jali: 'Jali (old rule)', jaliTop: 'Jali Top / Bottom', jaliSide: 'Jali Sides' };
export type DrawingCode = 'two-pala' | 'fixed' | 'door';
export const DRAWINGS: Record<DrawingCode, string> = { 'two-pala': 'Two-Pala Sliding', fixed: 'Fixed Window', door: 'Single Door' };
export type WindowDesign = {
  outerAdjustmentInches?: number;
  palaHeightAdjustmentInches?: number;
  palaWidthAdjustmentInches?: number;
  pricingSize?: 'ACTUAL' | 'STANDARD'; palaMinusWidth?: number; jaliMinusWidth?: number; jaliMinusHeight?: number;
  companyId: number; aluminiumColor: string; colorCode: string; aluminiumGauge: string; glassColor: string; glassGauge: string;
  glass2Color?: string; glass2Gauge?: string;
  withJali?: boolean;
  palaMinusHeight: number; minusWidthTwoPala: number; profiles: Partial<Record<ProfileRole, number>>;
  drawings: Array<{ drawing: DrawingCode; width: number; height: number; quantity: number }>;
};
export const emptyDesign = (): WindowDesign => ({ pricingSize: 'ACTUAL', palaMinusWidth: 0, jaliMinusWidth: 0, jaliMinusHeight: 0, companyId: 0, aluminiumColor: '', colorCode: '', aluminiumGauge: '', glassColor: '', glassGauge: '', palaMinusHeight: 0, minusWidthTwoPala: 0, profiles: {}, drawings: [{ drawing: 'two-pala', width: 0, height: 0, quantity: 1 }] });

export const selectClass = 'h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 disabled:cursor-not-allowed disabled:text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90';

export function WindowDrawing({ drawing, size = 'md' }: { drawing: DrawingCode; size?: 'sm' | 'md' }) {
  const [width, height] = size === 'sm' ? [44, 29] : [80, 52];
  return <svg viewBox="0 0 100 65" width={width} height={height} aria-label={DRAWINGS[drawing]} role="img" className="shrink-0 text-gray-500 dark:text-gray-400"><rect x="3" y="3" width="94" height="59" fill="none" stroke="currentColor" strokeWidth="3" />{drawing === 'two-pala' && <><path d="M50 3V62 M15 32H40 M60 32H85 M35 27L40 32L35 37 M65 27L60 32L65 37" fill="none" stroke="currentColor" strokeWidth="2" /></>}{drawing === 'fixed' && <path d="M35 20L65 45 M65 20L35 45" stroke="currentColor" />}{drawing === 'door' && <><path d="M10 5L85 32L10 60" fill="none" stroke="currentColor" /><circle cx="82" cy="32" r="2" fill="currentColor" /></>}</svg>;
}

// One numbered step of the quotation form, styled like the app's cards.
export function FormSection({ step, title, description, action, children }: { step: number; title: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] sm:p-6">
    <div className="mb-5 flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-500 dark:bg-brand-500/15">{step}</span>
        <div><h3 className="text-base font-semibold text-brand-500">{title}</h3>{description && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{description}</p>}</div>
      </div>
      {action}
    </div>
    {children}
  </section>;
}

// Number input with a unit shown inside the field.
function UnitInput({ value, unit, min, step, onChange, label }: { value: number; unit: string; min?: string; step?: number; onChange: (value: number) => void; label: string }) {
  return <div className="relative">
    <Input type="number" min={min} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} className="pr-10" />
    <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">{unit}</span>
    <span className="sr-only">{label}</span>
  </div>;
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</dt><dd className="mt-1 text-sm text-gray-800 dark:text-white/90">{children}</dd></div>;
}

export default function WindowDesignFields({ value, onChange, windowType, windowTypeField, materialsStep = 3 }: {
  value: WindowDesign; onChange: (design: WindowDesign) => void; windowType?: AluminiumWindowType;
  windowTypeField?: ReactNode; materialsStep?: number;
}) {
  const [companies, setCompanies] = useState<AluminiumCompany[]>([]);
  const [items, setItems] = useState<AluminiumCompanyItem[]>([]);
  const [loadedCompanyId, setLoadedCompanyId] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [outerCodes, setOuterCodes] = useState({ outerBottom: 'd26a', outerTop: 'd27' });
  const [editMaterials, setEditMaterials] = useState(false);
  const [editCutting, setEditCutting] = useState(false);
  const glassColorListId = useId();
  const glassGaugeListId = useId();
  useEffect(() => { let active = true; aluminiumApi.getCompanies().then((res) => { if (active) setCompanies(res?.data || res || []); }).catch(() => { if (active) setError('Unable to load companies.'); }); return () => { active = false; }; }, []);
  useEffect(() => {
    let active = true; setItems([]); setError('');
    if (!value.companyId) return;
    setLoading(true);
    aluminiumApi.getCompanyItems(value.companyId).then((res) => { if (active) { setItems(res?.data || res || []); setLoadedCompanyId(value.companyId); } })
      .catch(() => { if (active) setError('Unable to load company profiles.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [value.companyId]);
  useEffect(() => {
    if (value.companyId) return;
    const firstCompany = companies[0];
    if (firstCompany) onChange({ ...value, companyId: firstCompany.id });
  }, [companies, value, onChange]);
  const change = (next: Partial<WindowDesign>) => onChange({ ...value, ...next });
  const colors = [...new Set(items.map((item) => item.type))];
  const gauges = [...new Set(items.filter((item) => !value.aluminiumColor || item.type === value.aluminiumColor).map((item) => item.thickness))];
  const profiles = items.filter((item) => item.type === value.aluminiumColor && item.thickness === value.aluminiumGauge);
  const outerOptions = profileNameOptions(items);
  // Names can be selected before finish/gauge. Resolve a priced company item
  // only after both are selected; never borrow a rate from another variant.
  useEffect(() => {
    if (loadedCompanyId !== value.companyId || !value.aluminiumColor || !value.aluminiumGauge) return;
    const next = { ...value.profiles };
    const bottom = profiles.find((item) => profileCode(item.profileName) === outerCodes.outerBottom);
    const other = profiles.find((item) => profileCode(item.profileName) === outerCodes.outerTop);
    if (!next.outerBottom && !next.outerWidth && bottom) next.outerBottom = bottom.id;
    if (!next.outerTop && !next.outerLeft && !next.outerRight && !next.outerWidth && !next.outerHeight && other) {
      next.outerTop = other.id; next.outerLeft = other.id; next.outerRight = other.id;
    }
    if (Object.keys(next).some((key) => next[key as ProfileRole] !== value.profiles[key as ProfileRole])) onChange({ ...value, profiles: next });
  }, [items, loadedCompanyId, value, outerCodes, onChange]);
  const drawingLayouts = new Set(value.drawings.map((drawing) => drawing.drawing));
  const activeRules = getQuotationRules(windowType?.calculationConfig, [...drawingLayouts]);
  const outerAdjustment = value.outerAdjustmentInches ?? getOuterAdjustment(windowType?.calculationConfig);
  // Shown in shop terms: the engine stores pala height as a signed offset and
  // pala width as an offset on width ÷ 2, so minus width 2 pala = −2 × offset.
  const twoPala = drawingLayouts.has('two-pala');
  const heightOffset = value.palaHeightAdjustmentInches ?? windowType?.calculationConfig?.palaHeightAdjustmentInches;
  const widthOffset = value.palaWidthAdjustmentInches ?? windowType?.calculationConfig?.palaWidthAdjustmentInches;
  const palaMinusHeight = heightOffset === undefined ? undefined : Number((-heightOffset).toFixed(4)) || 0;
  const minusWidth2Pala = widthOffset === undefined ? undefined : Number((-2 * widthOffset).toFixed(4)) || 0;
  const visibleRoles = (Object.keys(PROFILE_LABELS) as ProfileRole[]).filter((role) => activeRules.some((rule) => rule.role === role));
  const rulesMissing = Boolean(windowType) && (!windowType?.calculationConfig || (!windowType.calculationConfig.rules.length && windowType.calculationConfig.outerAdjustmentInches === undefined));

  const profileGroups = [
    { title: 'Outer Frame', roles: visibleRoles.some((role) => role.startsWith('outer')) ? ['outerBottom', 'outerTop'] as ProfileRole[] : [] },
    { title: 'Inner Pala', roles: visibleRoles.filter((role) => role.startsWith('pala')) },
    { title: 'Divider & Jali', roles: [...visibleRoles.filter((role) => role === 'divider' || role === 'jali'), ...(twoPala && value.withJali ? ['jaliTop', 'jaliSide'] as ProfileRole[] : [])] },
  ].filter((group) => group.roles.length > 0);
  // The profile chosen for a role; outer top also covers left and right.
  const selectedIdFor = (role: ProfileRole) => {
    if (role === 'outerTop') {
      const sideIds = [value.profiles.outerTop || value.profiles.outerWidth, value.profiles.outerLeft || value.profiles.outerHeight, value.profiles.outerRight || value.profiles.outerHeight];
      return sideIds.every((id) => id === sideIds[0]) ? sideIds[0] : undefined;
    }
    return value.profiles[role] || (role === 'outerBottom' ? value.profiles.outerWidth : undefined);
  };
  const roleLabel = (role: ProfileRole) => role === 'outerTop' ? 'Outer Top / Sides' : PROFILE_LABELS[role];
  const companyName = companies.find((company) => company.id === value.companyId)?.name;
  const allRoles = profileGroups.flatMap((group) => group.roles);
  const missingRoles = allRoles.filter((role) => !items.some((item) => item.id === selectedIdFor(role)));
  const itemsReady = loadedCompanyId === value.companyId && !loading;
  const materialsComplete = Boolean(value.companyId && value.aluminiumColor && value.aluminiumGauge) && itemsReady && missingRoles.length === 0;
  // Collapsed summary once everything is chosen; opens itself when not.
  const showMaterialEditor = editMaterials || (itemsReady && !materialsComplete);

  return <>
    <FormSection step={materialsStep - 1} title="Window & Sizes" description="Enter each size the customer wants. Cutting plus/minus comes from the window type.">
      <div className="space-y-5">
        {windowTypeField}
        {rulesMissing && <p className="rounded-lg bg-warning-50 p-3 text-sm text-warning-700 dark:bg-warning-500/15 dark:text-orange-400">This window type has no cutting rules yet. Set them in Aluminium Setup → Window Types before calculating.</p>}
        <div>
          <div className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.7fr)_2.5rem] gap-3 px-1 pb-2 text-xs font-medium uppercase tracking-wide text-gray-400 md:grid">
            <span>Drawing</span><span>Width</span><span>Height</span><span>Qty</span><span />
          </div>
          <div className="space-y-3">
            {value.drawings.map((drawing, index) => <div key={index} className="grid grid-cols-2 gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-800 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.7fr)_2.5rem] md:items-center md:border-0 md:p-0">
              <div className="col-span-2 flex items-center gap-3 md:col-span-1">
                <WindowDrawing drawing={drawing.drawing} size="sm" />
                <select aria-label={`Drawing for size ${index + 1}`} className={selectClass} value={drawing.drawing} onChange={(event) => change({ drawings: value.drawings.map((row, i) => i === index ? { ...row, drawing: event.target.value as DrawingCode } : row) })}>{Object.entries(DRAWINGS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select>
              </div>
              {(['width', 'height', 'quantity'] as const).map((key) => <UnitInput key={key} label={`${key} for size ${index + 1}`} unit={key === 'quantity' ? 'pcs' : 'in'} min={key === 'quantity' ? '1' : '0'} step={key === 'quantity' ? 1 : 0.001} value={drawing[key]}
                onChange={(next) => change({ drawings: value.drawings.map((row, i) => i === index ? { ...row, [key]: next } : row) })} />)}
              <button type="button" aria-label={`Remove size ${index + 1}`} disabled={value.drawings.length <= 1} className="col-span-2 flex h-11 items-center justify-center rounded-lg text-gray-400 transition hover:bg-error-50 hover:text-error-600 disabled:cursor-not-allowed disabled:opacity-30 md:col-span-1"
                onClick={() => change({ drawings: value.drawings.filter((_, i) => i !== index) })}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg>
              </button>
            </div>)}
          </div>
          <button type="button" className="mt-3 text-sm font-medium text-brand-500 hover:text-brand-600" onClick={() => change({ drawings: [...value.drawings, { drawing: 'two-pala', width: 0, height: 0, quantity: 1 }] })}>+ Add another size</button>
        </div>

        <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 dark:border-gray-800 lg:flex-row lg:items-center lg:justify-between">
          {twoPala ? <label className="inline-flex cursor-pointer items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
            <span className="relative inline-flex">
              <input type="checkbox" className="peer sr-only" checked={Boolean(value.withJali)} onChange={(event) => change({ withJali: event.target.checked })} />
              <span className="h-6 w-11 rounded-full bg-gray-200 transition peer-checked:bg-brand-500 peer-focus-visible:ring-3 peer-focus-visible:ring-brand-500/20 dark:bg-gray-700" />
              <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
            </span>
            <span><span className="font-medium">With Jali</span> <span className="text-gray-500">— 1 per window, pala size, frame only</span></span>
          </label> : <span />}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-gray-500">Cutting:</span>
            <span className="rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-700 dark:bg-white/5 dark:text-gray-300">Outer cut exact · charged +{outerAdjustment}&quot;</span>
            {twoPala && palaMinusHeight !== undefined && <span className="rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-700 dark:bg-white/5 dark:text-gray-300">Pala height −{palaMinusHeight}&quot;</span>}
            {twoPala && minusWidth2Pala !== undefined && <span className="rounded-full bg-gray-100 px-2.5 py-1 font-medium text-gray-700 dark:bg-white/5 dark:text-gray-300">Width 2 pala −{minusWidth2Pala}&quot;</span>}
            <button type="button" aria-expanded={editCutting} className="font-medium text-brand-500 hover:text-brand-600" onClick={() => setEditCutting((open) => !open)}>{editCutting ? 'Done' : 'Adjust'}</button>
          </div>
        </div>
        {editCutting && <div className="rounded-xl bg-gray-50 p-4 dark:bg-white/[0.03]">
          <p className="mb-4 text-sm text-gray-500">For this quotation only. Outer is cut to the exact size and charged + outer plus · Pala sides = height − pala minus height · Pala top/bottom = (width − minus width 2 pala) ÷ 2.</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div><Label>Outer Plus — Charged, Every Side</Label><UnitInput label="Outer plus" unit="in" step={0.001} value={outerAdjustment} onChange={(next) => change({ outerAdjustmentInches: next })} /></div>
            {twoPala && <div><Label>Pala Minus Height</Label><UnitInput label="Pala minus height" unit="in" min="0" step={0.001} value={palaMinusHeight ?? 0} onChange={(next) => change({ palaHeightAdjustmentInches: -Math.max(0, next) })} /></div>}
            {twoPala && <div><Label>Minus Width 2 Pala</Label><UnitInput label="Minus width 2 pala" unit="in" min="0" step={0.001} value={minusWidth2Pala ?? 0} onChange={(next) => change({ palaWidthAdjustmentInches: -Math.max(0, next) / 2 })} /></div>}
            {/* Older saved quotations may carry these extra deductions. */}
            {value.palaMinusHeight > 0 && <div><Label>Extra Pala Minus Height (old quotation)</Label><UnitInput label="Extra pala minus height" unit="in" min="0" step={0.001} value={value.palaMinusHeight} onChange={(next) => change({ palaMinusHeight: next })} /></div>}
            {(value.palaMinusWidth || 0) > 0 && <div><Label>Extra Pala Minus Width (old quotation)</Label><UnitInput label="Extra pala minus width" unit="in" min="0" step={0.001} value={value.palaMinusWidth || 0} onChange={(next) => change({ palaMinusWidth: next })} /></div>}
            {value.minusWidthTwoPala > 0 && <div><Label>Extra Two-Pala Width Deduction (old quotation)</Label><UnitInput label="Extra two-pala width deduction" unit="in" min="0" value={value.minusWidthTwoPala} onChange={(next) => change({ minusWidthTwoPala: next })} /></div>}
            {/* Only for window types that still have an old manual jali rule. */}
            {activeRules.some((rule) => rule.axis === 'jaliHeight') && <div><Label>Jali Minus Height</Label><UnitInput label="Jali minus height" unit="in" min="0" step={0.001} value={value.jaliMinusHeight || 0} onChange={(next) => change({ jaliMinusHeight: next })} /></div>}
            {activeRules.some((rule) => rule.axis === 'jaliWidth') && <div><Label>Jali Minus Width</Label><UnitInput label="Jali minus width" unit="in" min="0" step={0.001} value={value.jaliMinusWidth || 0} onChange={(next) => change({ jaliMinusWidth: next })} /></div>}
          </div>
        </div>}
      </div>
    </FormSection>

    <FormSection step={materialsStep} title="Materials" description="Prefilled from Quotation Settings."
      action={!showMaterialEditor || editMaterials ? <button type="button" className="rounded-lg px-3 py-1.5 text-sm font-medium text-brand-500 ring-1 ring-inset ring-brand-200 transition hover:bg-brand-50 dark:ring-brand-500/30 dark:hover:bg-brand-500/10" onClick={() => setEditMaterials((open) => !open)}>{editMaterials ? 'Done' : 'Change'}</button> : undefined}>
      {error && <p role="alert" className="mb-4 text-sm text-error-600">{error}</p>}
      {!showMaterialEditor ? <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Detail label="Aluminium">{loading ? 'Loading…' : <>{companyName || '—'} · {value.aluminiumColor || '—'} · {value.aluminiumGauge || '—'}{value.colorCode && <span className="text-gray-500"> · Code {value.colorCode}</span>}</>}</Detail>
        <Detail label="Glass">{value.glassColor || value.glassGauge ? `${value.glassColor || '—'} ${value.glassGauge}` : '—'}{(value.glass2Color || value.glass2Gauge) && <span className="block text-gray-500">Glass 2: {value.glass2Color || '—'} {value.glass2Gauge}</span>}<span className="block text-xs text-gray-400">Priced in Charges, by rate per sq ft.</span></Detail>
        <div className="sm:col-span-2"><Detail label="Profiles">
          {allRoles.length ? <div className="mt-1 flex flex-wrap gap-2">{allRoles.map((role) => {
            const item = items.find((row) => row.id === selectedIdFor(role));
            return <span key={role} className="inline-flex items-center gap-1.5 rounded-lg bg-gray-50 px-2.5 py-1.5 text-xs dark:bg-white/5"><span className="text-gray-500">{roleLabel(role)}</span><span className="font-medium text-gray-800 dark:text-white/90">{item?.profileName || '—'}</span>{item && <span className="text-gray-400">Rs {item.amount}/ft</span>}</span>;
          })}</div> : <span className="text-gray-500">Choose a window type to load its profiles.</span>}
        </Detail></div>
        <Detail label="Charge by">{value.pricingSize === 'STANDARD' ? 'Standard size (cut lengths)' : 'Actual size (entered dimensions)'}</Detail>
      </dl> : <div className="space-y-6">
        {itemsReady && !materialsComplete && !editMaterials && <p className="rounded-lg bg-warning-50 p-3 text-sm text-warning-700 dark:bg-warning-500/15 dark:text-orange-400">Some materials are not chosen yet{missingRoles.length ? `: ${missingRoles.map(roleLabel).join(', ')}` : ''}. Choose them below, or set defaults in Quotation Settings.</p>}
        <div>
          <h4 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">Aluminium</h4>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div><Label>Company</Label><select className={selectClass} value={value.companyId || ''} onChange={(event) => change({ companyId: Number(event.target.value), aluminiumColor: '', aluminiumGauge: '', profiles: {} })}><option value="">Select company</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></div>
            <div><Label>Colour</Label><select className={selectClass} disabled={loading} value={value.aluminiumColor} onChange={(event) => change({ aluminiumColor: event.target.value, aluminiumGauge: '', profiles: {} })}><option value="">{loading ? 'Loading...' : 'Select colour'}</option>{colors.map((color) => <option key={color}>{color}</option>)}</select></div>
            <div><Label>Colour Code</Label><Input value={value.colorCode} onChange={(event) => change({ colorCode: event.target.value })} placeholder="e.g. LH23" /></div>
            <div><Label>Gauge</Label><select className={selectClass} value={value.aluminiumGauge} onChange={(event) => change({ aluminiumGauge: event.target.value, profiles: {} })}><option value="">Select gauge</option>{gauges.map((gauge) => <option key={gauge}>{gauge}</option>)}</select></div>
          </div>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">Glass <span className="font-normal text-gray-400">(priced in Charges by rate per sq ft)</span></h4>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div><Label>Glass Colour</Label><Input list={glassColorListId} value={value.glassColor} onChange={(event) => change({ glassColor: event.target.value })} placeholder="e.g. Green Reflective" /></div>
            <div><Label>Glass Gauge</Label><Input list={glassGaugeListId} value={value.glassGauge} onChange={(event) => change({ glassGauge: event.target.value })} placeholder="e.g. 6mm" /></div>
            <div><Label>Glass 2 Colour</Label><Input list={glassColorListId} value={value.glass2Color || ''} onChange={(event) => change({ glass2Color: event.target.value })} placeholder="Optional" /></div>
            <div><Label>Glass 2 Gauge</Label><Input list={glassGaugeListId} value={value.glass2Gauge || ''} onChange={(event) => change({ glass2Gauge: event.target.value })} placeholder="Optional" /></div>
            <datalist id={glassColorListId}>{GLASS_COLORS.map((option) => <option key={option} value={option} />)}</datalist>
            <datalist id={glassGaugeListId}>{GLASS_GAUGES.map((option) => <option key={option} value={option} />)}</datalist>
          </div>
        </div>
        {profileGroups.map((group) => <div key={group.title}>
          <h4 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">{group.title}</h4>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{group.roles.map((role) => {
            const sharedOuter = role === 'outerTop';
            const label = roleLabel(role);
            const sideIds = [value.profiles.outerTop || value.profiles.outerWidth, value.profiles.outerLeft || value.profiles.outerHeight, value.profiles.outerRight || value.profiles.outerHeight];
            const differentSides = sharedOuter && new Set(sideIds.filter(Boolean)).size > 1;
            const selectedId = selectedIdFor(role);
            const selectedProfile = items.find((item) => item.id === selectedId);
            const outer = role === 'outerBottom' || sharedOuter;
            const selectedCode = selectedProfile ? profileCode(selectedProfile.profileName) : differentSides ? '' : outerCodes[sharedOuter ? 'outerTop' : 'outerBottom'];
            // Outer bottom lists only sill sections; keep a saved legacy choice visible.
            const roleOuterOptions = role === 'outerBottom' ? outerOptions.filter((item) => isOuterBottomCode(item.code) || item.code === selectedCode) : outerOptions;
            const options = [...profiles].sort((a, b) => a.profileName.localeCompare(b.profileName, undefined, { numeric: true }));
            return <div key={role}>
              <Label>{label}</Label>
              <select aria-label={label + ' profile'} disabled={loading} className={selectClass} value={outer ? selectedCode : selectedId || ''} onChange={(event) => {
                const code = event.target.value;
                if (outer) setOuterCodes((current) => ({ ...current, [sharedOuter ? 'outerTop' : 'outerBottom']: code }));
                const id = outer ? profiles.find((item) => profileCode(item.profileName) === code)?.id : code ? Number(code) : undefined;
                change({ profiles: sharedOuter ? { ...value.profiles,
                  // Preserve the bottom's legacy selection before replacing the
                  // width/height pair aliases with explicit side selections.
                  outerBottom: value.profiles.outerBottom || value.profiles.outerWidth,
                  outerTop: id, outerLeft: id, outerRight: id, outerWidth: undefined, outerHeight: undefined,
                } : role === 'outerBottom' ? { ...value.profiles, outerBottom: id,
                  outerTop: value.profiles.outerTop || value.profiles.outerWidth,
                  outerLeft: value.profiles.outerLeft || value.profiles.outerHeight,
                  outerRight: value.profiles.outerRight || value.profiles.outerHeight,
                  outerWidth: undefined, outerHeight: undefined,
                } : { ...value.profiles, [role]: id } });
              }}>
                <option value="">Choose profile</option>
                {outer ? roleOuterOptions.map((item) => <option key={item.code} value={item.code}>{item.name}</option>) : options.map((item) => <option key={item.id} value={item.id}>{item.profileName}</option>)}
              </select>
              {outer && selectedCode && !outerOptions.some((item) => item.code === selectedCode) && !loading && <p className="mt-1 text-xs text-warning-600">{sharedOuter ? 'D27' : 'D26-A'} is not in this company&apos;s items. Select another profile.</p>}
              {outer && selectedCode && value.aluminiumColor && value.aluminiumGauge && !profiles.some((item) => profileCode(item.profileName) === selectedCode) && <p className="mt-1 text-xs text-warning-600">Not available in the selected colour and gauge.</p>}
              {differentSides && <p className="mt-1 text-xs text-warning-600">This saved quotation has different profiles on these sides. Choosing one replaces all three.</p>}
              {selectedProfile && <p className="mt-1 text-xs text-gray-500">Rs. {selectedProfile.amount} / ft</p>}
            </div>;
          })}</div>
        </div>)}
        {!profileGroups.length && <p className="text-sm text-gray-500">Choose a window type to load its profiles.</p>}
        <div className="max-w-sm"><Label>Charge By</Label><select className={selectClass} value={value.pricingSize || 'STANDARD'} onChange={(event) => change({ pricingSize: event.target.value as 'ACTUAL' | 'STANDARD' })}><option value="ACTUAL">Actual size — entered dimensions</option><option value="STANDARD">Standard size — calculated cut lengths</option></select><p className="mt-1 text-xs text-gray-500">For pala and jali. The outer is always charged at size + outer plus; stock uses the cut length.</p></div>
      </div>}
    </FormSection>
  </>;
}
