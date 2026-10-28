"use client";

import { useEffect, useState } from 'react';
import { aluminiumApi, AluminiumCompany, AluminiumCompanyItem, AluminiumWindowType, ProfileRole } from '@/lib/api/aluminium';
import Input from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import Button from '@/components/ui/button/Button';

export const PROFILE_LABELS: Record<ProfileRole, string> = { outerWidth: 'Outer — Width Profile', outerHeight: 'Outer — Height Profile', palaTop: 'Pala Top', palaBottom: 'Pala Bottom', pala23: 'Pala 23', pala28: 'Pala 28', divider: 'Divider', jali: 'Jali' };
export type DrawingCode = 'two-pala' | 'fixed' | 'door';
export const DRAWINGS: Record<DrawingCode, string> = { 'two-pala': 'Two-Pala Sliding', fixed: 'Fixed Window', door: 'Single Door' };
export type WindowDesign = {
  companyId: number; aluminiumColor: string; colorCode: string; aluminiumGauge: string; glassColor: string; glassGauge: string;
  palaMinusHeight: number; minusWidthTwoPala: number; profiles: Partial<Record<ProfileRole, number>>;
  drawings: Array<{ drawing: DrawingCode; width: number; height: number; quantity: number }>;
};
export const emptyDesign = (): WindowDesign => ({ companyId: 0, aluminiumColor: '', colorCode: '', aluminiumGauge: '', glassColor: '', glassGauge: '', palaMinusHeight: 0, minusWidthTwoPala: 0, profiles: {}, drawings: [{ drawing: 'two-pala', width: 0, height: 0, quantity: 1 }] });

export function WindowDrawing({ drawing }: { drawing: DrawingCode }) {
  return <svg viewBox="0 0 100 65" width="80" height="52" aria-label={DRAWINGS[drawing]} role="img"><rect x="3" y="3" width="94" height="59" fill="none" stroke="currentColor" strokeWidth="3" />{drawing === 'two-pala' && <><path d="M50 3V62 M15 32H40 M60 32H85 M35 27L40 32L35 37 M65 27L60 32L65 37" fill="none" stroke="currentColor" strokeWidth="2" /></>}{drawing === 'fixed' && <path d="M35 20L65 45 M65 20L35 45" stroke="currentColor" />}{drawing === 'door' && <><path d="M10 5L85 32L10 60" fill="none" stroke="currentColor" /><circle cx="82" cy="32" r="2" fill="currentColor" /></>}</svg>;
}

export default function WindowDesignFields({ value, onChange, windowType }: { value: WindowDesign; onChange: (design: WindowDesign) => void; windowType?: AluminiumWindowType }) {
  const [companies, setCompanies] = useState<AluminiumCompany[]>([]);
  const [items, setItems] = useState<AluminiumCompanyItem[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => { let active = true; aluminiumApi.getCompanies().then((res) => { if (active) setCompanies(res?.data || res || []); }).catch(() => { if (active) setError('Unable to load companies.'); }); return () => { active = false; }; }, []);
  useEffect(() => {
    let active = true; setItems([]); setError('');
    if (!value.companyId) return;
    setLoading(true);
    aluminiumApi.getCompanyItems(value.companyId).then((res) => { if (active) setItems(res?.data || res || []); })
      .catch(() => { if (active) setError('Unable to load company profiles.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [value.companyId]);
  const change = (next: Partial<WindowDesign>) => onChange({ ...value, ...next });
  const colors = [...new Set(items.map((item) => item.type))];
  const gauges = [...new Set(items.filter((item) => !value.aluminiumColor || item.type === value.aluminiumColor).map((item) => item.thickness))];
  const profiles = items.filter((item) => item.type === value.aluminiumColor && item.thickness === value.aluminiumGauge);
  const selectClass = 'w-full rounded-xl border bg-transparent p-3 text-sm';
  return <div className="space-y-5 rounded-2xl border p-5">
    <h3 className="text-lg font-semibold">Window Materials & Profiles</h3>
    <p className="text-sm text-gray-500">Automatic allowances: outer width/height +3 inches per cut; pala top −0.8 inches and pala bottom −0.8 inches per cut. Aluminium is priced per running foot.</p>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <div><Label>Aluminium Company</Label><select className={selectClass} value={value.companyId || ''} onChange={(event) => change({ companyId: Number(event.target.value), aluminiumColor: '', aluminiumGauge: '', profiles: {} })}><option value="">Select company</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}</select></div>
      <div><Label>Aluminium Colour</Label><select className={selectClass} disabled={loading} value={value.aluminiumColor} onChange={(event) => change({ aluminiumColor: event.target.value, aluminiumGauge: '', profiles: {} })}><option value="">{loading ? 'Loading...' : 'Select colour / finish'}</option>{colors.map((color) => <option key={color}>{color}</option>)}</select></div>
      <div><Label>Colour Code</Label><Input value={value.colorCode} onChange={(event) => change({ colorCode: event.target.value })} placeholder="e.g. LH23" /></div>
      <div><Label>Aluminium Gauge</Label><select className={selectClass} value={value.aluminiumGauge} onChange={(event) => change({ aluminiumGauge: event.target.value, profiles: {} })}><option value="">Select gauge</option>{gauges.map((gauge) => <option key={gauge}>{gauge}</option>)}</select></div>
      <div><Label>Glass Colour</Label><Input value={value.glassColor} onChange={(event) => change({ glassColor: event.target.value })} placeholder="e.g. Green Reflective" /></div>
      <div><Label>Glass Gauge</Label><Input value={value.glassGauge} onChange={(event) => change({ glassGauge: event.target.value })} placeholder="e.g. 6mm" /></div>
      <div><Label>Pala Minus Height (inches)</Label><Input type="number" min="0" step={0.001} value={value.palaMinusHeight} onChange={(event) => change({ palaMinusHeight: Number(event.target.value) })} /></div>
      <div><Label>Minus Width — 2 Pala (inches)</Label><Input type="number" min="0" step={0.001} value={value.minusWidthTwoPala} onChange={(event) => change({ minusWidthTwoPala: Number(event.target.value) })} /></div>
    </div>
    <div className="grid grid-cols-1 gap-4 border-t pt-4 md:grid-cols-4">{(Object.keys(PROFILE_LABELS) as ProfileRole[]).map((role) => <div key={role}><Label>{PROFILE_LABELS[role]}</Label><select className={selectClass} value={value.profiles[role] || ''} onChange={(event) => change({ profiles: { ...value.profiles, [role]: event.target.value ? Number(event.target.value) : undefined } })}><option value="">Select profile</option>{profiles.map((item) => <option key={item.id} value={item.id}>{item.profileName} — {item.thickness} — {item.type} — Rs. {item.amount}</option>)}</select></div>)}</div>
    {!windowType?.calculationConfig?.rules.length && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Set up this window type&apos;s cutting rules, stock length unit and price basis in Aluminium Setup → Window Types before calculating.</p>}
    {windowType?.calculationConfig && <p className="text-sm text-gray-500">Company rates: per running foot. Stock lengths: {windowType.calculationConfig.stockLengthUnit}. Glass details are recorded; glass cost is not included in the aluminium material total.</p>}
    <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-sm"><thead className="bg-gray-50 dark:bg-gray-800"><tr><th className="p-3 text-left">Drawing</th><th className="p-3">Width (inches)</th><th className="p-3">Height (inches)</th><th className="p-3">Quantity</th><th /></tr></thead><tbody>{value.drawings.map((drawing, index) => <tr key={index} className="border-t"><td className="p-3"><div className="flex items-center gap-2"><WindowDrawing drawing={drawing.drawing} /><select className={selectClass} value={drawing.drawing} onChange={(event) => change({ drawings: value.drawings.map((row, i) => i === index ? { ...row, drawing: event.target.value as DrawingCode } : row) })}>{Object.entries(DRAWINGS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></div></td>{(['width', 'height', 'quantity'] as const).map((key) => <td className="p-3" key={key}><Input type="number" min={key === 'quantity' ? '1' : '0'} step={key === 'quantity' ? 1 : 0.001} value={drawing[key]} onChange={(event) => change({ drawings: value.drawings.map((row, i) => i === index ? { ...row, [key]: Number(event.target.value) } : row) })} /></td>)}<td><button type="button" disabled={value.drawings.length <= 1} className="text-red-600 disabled:opacity-30" onClick={() => change({ drawings: value.drawings.filter((_, i) => i !== index) })}>Remove</button></td></tr>)}</tbody></table></div>
    <Button type="button" variant="outline" onClick={() => change({ drawings: [...value.drawings, { drawing: 'two-pala', width: 0, height: 0, quantity: 1 }] })}>+ Add Drawing / Size</Button>
  </div>;
}
