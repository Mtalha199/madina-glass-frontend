"use client";

import { useEffect, useState } from 'react';
import { aluminiumApi, AluminiumCompany, AluminiumCompanyItem, AluminiumWindowType, ProfileRole } from '@/lib/api/aluminium';
import Input from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import Button from '@/components/ui/button/Button';
import { getOuterAdjustment, getQuotationRules } from '@/lib/aluminium-cutting-rules';
import { isOuterBottomCode, profileCode, profileNameOptions } from '@/lib/aluminium-profile-selection';

export const PROFILE_LABELS: Record<ProfileRole, string> = { outerLeft: 'Outer Left', outerRight: 'Outer Right', outerTop: 'Outer Top', outerBottom: 'Outer Bottom', outerWidth: 'Outer Width (legacy)', outerHeight: 'Outer Height (legacy)', palaTop: 'Pala Top', palaLeft: 'Pala Left', palaRight: 'Pala Right', palaBottom: 'Pala Bottom', pala23: 'Pala 23', pala28: 'Pala 28', divider: 'Divider', jali: 'Jali' };
export type DrawingCode = 'two-pala' | 'fixed' | 'door';
export const DRAWINGS: Record<DrawingCode, string> = { 'two-pala': 'Two-Pala Sliding', fixed: 'Fixed Window', door: 'Single Door' };
export type WindowDesign = {
  outerAdjustmentInches?: number;
  palaHeightAdjustmentInches?: number;
  palaWidthAdjustmentInches?: number;
  pricingSize?: 'ACTUAL' | 'STANDARD'; palaMinusWidth?: number; jaliMinusWidth?: number; jaliMinusHeight?: number;
  companyId: number; aluminiumColor: string; colorCode: string; aluminiumGauge: string; glassColor: string; glassGauge: string;
  palaMinusHeight: number; minusWidthTwoPala: number; profiles: Partial<Record<ProfileRole, number>>;
  drawings: Array<{ drawing: DrawingCode; width: number; height: number; quantity: number }>;
};
export const emptyDesign = (): WindowDesign => ({ pricingSize: 'ACTUAL', palaMinusWidth: 0, jaliMinusWidth: 0, jaliMinusHeight: 0, companyId: 0, aluminiumColor: '', colorCode: '', aluminiumGauge: '', glassColor: '', glassGauge: '', palaMinusHeight: 0, minusWidthTwoPala: 0, profiles: {}, drawings: [{ drawing: 'two-pala', width: 0, height: 0, quantity: 1 }] });

export function WindowDrawing({ drawing }: { drawing: DrawingCode }) {
  return <svg viewBox="0 0 100 65" width="80" height="52" aria-label={DRAWINGS[drawing]} role="img"><rect x="3" y="3" width="94" height="59" fill="none" stroke="currentColor" strokeWidth="3" />{drawing === 'two-pala' && <><path d="M50 3V62 M15 32H40 M60 32H85 M35 27L40 32L35 37 M65 27L60 32L65 37" fill="none" stroke="currentColor" strokeWidth="2" /></>}{drawing === 'fixed' && <path d="M35 20L65 45 M65 20L35 45" stroke="currentColor" />}{drawing === 'door' && <><path d="M10 5L85 32L10 60" fill="none" stroke="currentColor" /><circle cx="82" cy="32" r="2" fill="currentColor" /></>}</svg>;
}

export default function WindowDesignFields({ value, onChange, windowType }: { value: WindowDesign; onChange: (design: WindowDesign) => void; windowType?: AluminiumWindowType }) {
  const [companies, setCompanies] = useState<AluminiumCompany[]>([]);
  const [items, setItems] = useState<AluminiumCompanyItem[]>([]);
  const [loadedCompanyId, setLoadedCompanyId] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [outerCodes, setOuterCodes] = useState({ outerBottom: 'd26a', outerTop: 'd27' });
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
  const visibleRoles = (Object.keys(PROFILE_LABELS) as ProfileRole[]).filter((role) => activeRules.some((rule) => rule.role === role));
  const selectClass = 'w-full rounded-xl border bg-transparent p-3 text-sm';
  return <div className="space-y-5 rounded-2xl border p-5">
    <h3 className="text-lg font-semibold">Window Materials & Profiles</h3>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <div><Label>Outer Plus / Minus (inches)</Label><div className="grid grid-cols-2 gap-2">
        <select aria-label="Quotation outer adjustment direction" className={selectClass} value={outerAdjustment < 0 || Object.is(outerAdjustment, -0) ? 'subtract' : 'add'} onChange={(event) => change({ outerAdjustmentInches: (event.target.value === 'subtract' ? -1 : 1) * Math.abs(outerAdjustment) })}><option value="add">Add (+)</option><option value="subtract">Subtract (−)</option></select>
        <Input type="number" min="0" step={0.001} value={Math.abs(outerAdjustment)} onChange={(event) => change({ outerAdjustmentInches: (outerAdjustment < 0 || Object.is(outerAdjustment, -0) ? -1 : 1) * Math.abs(Number(event.target.value)) })} />
      </div><p className="mt-1 text-xs text-gray-500">Prefilled from the window type&apos;s outer rule; applies to all sides.</p></div>
      {drawingLayouts.has('two-pala') && (['palaHeightAdjustmentInches', 'palaWidthAdjustmentInches'] as const).map((key) => {
        const adjustment = value[key] ?? windowType?.calculationConfig?.[key];
        if (adjustment === undefined) return null;
        const negative = adjustment < 0 || Object.is(adjustment, -0);
        return <div key={key}><Label>Pala {key === 'palaHeightAdjustmentInches' ? 'Height' : 'Width'} Plus / Minus (inches)</Label><div className="grid grid-cols-2 gap-2">
          <select aria-label={'Quotation ' + key + ' direction'} className={selectClass} value={negative ? 'subtract' : 'add'} onChange={(event) => change({ [key]: (event.target.value === 'subtract' ? -1 : 1) * Math.abs(adjustment) })}><option value="add">Add (+)</option><option value="subtract">Subtract (−)</option></select>
          <Input type="number" min="0" step={0.001} value={Math.abs(adjustment)} onChange={(event) => change({ [key]: (negative ? -1 : 1) * Math.abs(Number(event.target.value)) })} />
        </div><p className="mt-1 text-xs text-gray-500">Saved sliding rule: {key === 'palaHeightAdjustmentInches' ? 'height → left & right' : 'width ÷ 2 → top & bottom'}.</p></div>;
      })}
      <div><Label>Charge By Size</Label><select className={selectClass} value={value.pricingSize || 'STANDARD'} onChange={(event) => change({ pricingSize: event.target.value as 'ACTUAL' | 'STANDARD' })}><option value="ACTUAL">Actual Size — Entered Dimensions</option><option value="STANDARD">Standard Size — Calculated Cut Lengths</option></select><p className="mt-1 text-xs text-gray-500">A 21-inch outer cut at 24 inches is charged as 21 inches with Actual, or 24 inches with Standard. Company rate per foot stays the same; stock always uses the cut length.</p></div>
      <div><Label>Aluminium Company</Label><select className={selectClass} value={value.companyId || ''} onChange={(event) => change({ companyId: Number(event.target.value), aluminiumColor: '', aluminiumGauge: '', profiles: {} })}><option value="">Select company</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></div>
      <div><Label>Aluminium Colour</Label><select className={selectClass} disabled={loading} value={value.aluminiumColor} onChange={(event) => change({ aluminiumColor: event.target.value, aluminiumGauge: '', profiles: {} })}><option value="">{loading ? 'Loading...' : 'Select colour / finish'}</option>{colors.map((color) => <option key={color}>{color}</option>)}</select></div>
      <div><Label>Colour Code</Label><Input value={value.colorCode} onChange={(event) => change({ colorCode: event.target.value })} placeholder="e.g. LH23" /></div>
      <div><Label>Aluminium Gauge</Label><select className={selectClass} value={value.aluminiumGauge} onChange={(event) => change({ aluminiumGauge: event.target.value, profiles: {} })}><option value="">Select gauge</option>{gauges.map((gauge) => <option key={gauge}>{gauge}</option>)}</select></div>
      <div><Label>Glass Colour</Label><Input value={value.glassColor} onChange={(event) => change({ glassColor: event.target.value })} placeholder="e.g. Green Reflective" /></div>
      <div><Label>Glass Gauge</Label><Input value={value.glassGauge} onChange={(event) => change({ glassGauge: event.target.value })} placeholder="e.g. 6mm" /></div>
    </div>
    <details className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
      <summary className="cursor-pointer font-medium">Additional / Legacy Adjustments (optional)</summary>
      <p className="mt-2 text-sm text-gray-500">These extra deductions apply before the shop rule adjustment. Leave them at zero to use the saved rules as-is.</p>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
      {activeRules.some((rule) => rule.axis === 'palaHeight') && <div><Label>Pala Minus Height (inches)</Label><Input type="number" min="0" step={0.001} value={value.palaMinusHeight} onChange={(event) => change({ palaMinusHeight: Number(event.target.value) })} /></div>}
      {activeRules.some((rule) => rule.axis === 'palaWidth') && <div><Label>Pala Minus Width — Per Pala (inches)</Label><Input type="number" min="0" step={0.001} value={value.palaMinusWidth || 0} onChange={(event) => change({ palaMinusWidth: Number(event.target.value) })} /></div>}
      <div><Label>Jali Minus Height (inches)</Label><Input type="number" min="0" step={0.001} value={value.jaliMinusHeight || 0} onChange={(event) => change({ jaliMinusHeight: Number(event.target.value) })} /></div>
      <div><Label>Jali Minus Width (inches)</Label><Input type="number" min="0" step={0.001} value={value.jaliMinusWidth || 0} onChange={(event) => change({ jaliMinusWidth: Number(event.target.value) })} /></div>
      {value.minusWidthTwoPala > 0 && <div><Label>Previous Total Two-Pala Width Deduction (inches)</Label><Input type="number" min="0" value={value.minusWidthTwoPala} onChange={(event) => change({ minusWidthTwoPala: Number(event.target.value) })} /></div>}
      </div>
    </details>
    <div className="space-y-5 border-t pt-4">
      {[
        { title: 'Outer Frame — Select Profiles', roles: visibleRoles.some((role) => role.startsWith('outer')) ? ['outerBottom', 'outerTop'] as ProfileRole[] : [] },
        { title: 'Inner Pala — Select Profiles', roles: visibleRoles.filter((role) => role.startsWith('pala')) },
        { title: 'Divider & Jali — Select Profiles', roles: visibleRoles.filter((role) => role === 'divider' || role === 'jali') },
      ].filter((group) => group.roles.length > 0).map((group) => <section key={group.title} className="rounded-xl bg-gray-50 p-4 dark:bg-white/5">
        <h4 className="mb-4 font-semibold">{group.title}</h4>
        <div className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${group.roles.some((role) => role.startsWith('outer')) ? '' : 'xl:grid-cols-4'}`}>{group.roles.map((role) => {
          const sharedOuter = role === 'outerTop';
          const label = sharedOuter ? 'Outer Top / Left / Right' : PROFILE_LABELS[role];
          const sideIds = [value.profiles.outerTop || value.profiles.outerWidth, value.profiles.outerLeft || value.profiles.outerHeight, value.profiles.outerRight || value.profiles.outerHeight];
          const differentSides = sharedOuter && new Set(sideIds.filter(Boolean)).size > 1;
          const selectedId = sharedOuter ? (sideIds.every((id) => id === sideIds[0]) ? sideIds[0] : undefined)
            : value.profiles[role] || (role === 'outerBottom' ? value.profiles.outerWidth : undefined);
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
            <option value="">Choose profile for {label}</option>
            {outer ? roleOuterOptions.map((item) => <option key={item.code} value={item.code}>{item.name}</option>) : options.map((item) => <option key={item.id} value={item.id}>{item.profileName}</option>)}
          </select>
          {outer && selectedCode && !outerOptions.some((item) => item.code === selectedCode) && !loading && <p className="mt-1 text-xs text-amber-700">{sharedOuter ? 'D27' : 'D26-A'} is not in this company&apos;s items. Select another profile.</p>}
          {outer && selectedCode && value.aluminiumColor && value.aluminiumGauge && !profiles.some((item) => profileCode(item.profileName) === selectedCode) && <p className="mt-1 text-xs text-amber-700">This profile is not available in the selected colour and gauge.</p>}
          {differentSides && <p className="mt-1 text-xs text-amber-700">This saved quotation has different profiles on these sides. Choose one profile to replace all three; existing selections are retained until then.</p>}
          {selectedProfile && <p className="mt-1 text-xs text-gray-500">Rs. {selectedProfile.amount} / ft</p>}
        </div>;
        })}</div>
      </section>)}
      {visibleRoles.length === 0 && <p className="text-sm text-amber-700">Choose a window type and a drawing with saved cutting rules to load its profile fields.</p>}
    </div>
    {!windowType?.calculationConfig || (!windowType.calculationConfig.rules.length && windowType.calculationConfig.outerAdjustmentInches === undefined) ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Set up this window type&apos;s cutting rules, stock length unit and price basis in Aluminium Setup → Window Types before calculating.</p> : null}
    {windowType?.calculationConfig && <p className="text-sm text-gray-500">Company rates: per running foot. Stock lengths: {windowType.calculationConfig.stockLengthUnit}. Glass details are recorded; glass cost is not included in the aluminium material total.</p>}
    <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-sm"><thead className="bg-gray-50 dark:bg-gray-800"><tr><th className="p-3 text-left">Drawing</th><th className="p-3">Width (inches)</th><th className="p-3">Height (inches)</th><th className="p-3">Quantity</th><th /></tr></thead><tbody>{value.drawings.map((drawing, index) => <tr key={index} className="border-t"><td className="p-3"><div className="flex items-center gap-2"><WindowDrawing drawing={drawing.drawing} /><select className={selectClass} value={drawing.drawing} onChange={(event) => change({ drawings: value.drawings.map((row, i) => i === index ? { ...row, drawing: event.target.value as DrawingCode } : row) })}>{Object.entries(DRAWINGS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></div></td>{(['width', 'height', 'quantity'] as const).map((key) => <td className="p-3" key={key}><Input type="number" min={key === 'quantity' ? '1' : '0'} step={key === 'quantity' ? 1 : 0.001} value={drawing[key]} onChange={(event) => change({ drawings: value.drawings.map((row, i) => i === index ? { ...row, [key]: Number(event.target.value) } : row) })} /></td>)}<td><button type="button" disabled={value.drawings.length <= 1} className="text-red-600 disabled:opacity-30" onClick={() => change({ drawings: value.drawings.filter((_, i) => i !== index) })}>Remove</button></td></tr>)}</tbody></table></div>
    <Button type="button" variant="outline" onClick={() => change({ drawings: [...value.drawings, { drawing: 'two-pala', width: 0, height: 0, quantity: 1 }] })}>+ Add Drawing / Size</Button>
  </div>;
}
