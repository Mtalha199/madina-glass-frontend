"use client";

import { useEffect, useState } from 'react';
import { aluminiumApi, AluminiumCompany, AluminiumCompanyItem } from '@/lib/api/aluminium';
import Input from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import { FormSection, selectClass } from './WindowDesignFields';

/**
 * A length sale: aluminium profiles sold by length with no window, e.g.
 * "D-26, 7 ft × 2". A length equal to a bar's length takes the whole bar;
 * a shorter piece is cut from a bar and the leftover goes to off-cuts.
 */
export type LengthLine = { companyItemId: number; feet: number; inches: number; quantity: number; rate: string };
export type LengthSale = { companyId: number; color: string; gauge: string; lines: LengthLine[] };

export const emptyLengthLine = (): LengthLine => ({ companyItemId: 0, feet: 0, inches: 0, quantity: 1, rate: '' });
export const emptyLengthSale = (): LengthSale => ({ companyId: 0, color: '', gauge: '', lines: [emptyLengthLine()] });
export const lineInches = (line: LengthLine) => (Number(line.feet) || 0) * 12 + (Number(line.inches) || 0);
/** Inches → whole feet and the inches left, for editing a saved line. */
export const splitInches = (total: number) => {
  const feet = Math.floor(total / 12 + 1e-9);
  return { feet, inches: Math.round((total - feet * 12) * 100) / 100 };
};

const money = (value: number) => `Rs. ${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const lengthText = (inches: number) => {
  const { feet, inches: rest } = splitInches(inches);
  return rest ? `${feet} ft ${rest} in` : `${feet} ft`;
};

export default function LengthSaleFields({ value, onChange, step = 2 }: { value: LengthSale; onChange: (value: LengthSale) => void; step?: number }) {
  const [companies, setCompanies] = useState<AluminiumCompany[]>([]);
  const [items, setItems] = useState<AluminiumCompanyItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    aluminiumApi.getCompanies().then((res) => { if (active) setCompanies(res?.data || res || []); }).catch(() => { if (active) setError('Unable to load companies.'); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (value.companyId || !companies[0]) return;
    onChange({ ...value, companyId: companies[0].id });
  }, [companies, value, onChange]);
  useEffect(() => {
    let active = true; setItems([]); setError('');
    if (!value.companyId) return;
    setLoading(true);
    aluminiumApi.getCompanyItems(value.companyId).then((res) => { if (active) setItems(res?.data || res || []); })
      .catch(() => { if (active) setError('Unable to load company profiles.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [value.companyId]);

  const colors = [...new Set(items.map((item) => item.type))];
  const gauges = [...new Set(items.filter((item) => !value.color || item.type === value.color).map((item) => item.thickness))];
  const profiles = items.filter((item) => item.type === value.color && item.thickness === value.gauge)
    .sort((a, b) => a.profileName.localeCompare(b.profileName, undefined, { numeric: true }));
  const change = (next: Partial<LengthSale>) => onChange({ ...value, ...next });
  // A different company, colour or gauge has different profiles: clear the picks.
  const changeMaterial = (next: Partial<LengthSale>) => change({ ...next, lines: value.lines.map((line) => ({ ...line, companyItemId: 0, rate: '' })) });
  const changeLine = (index: number, next: Partial<LengthLine>) => change({ lines: value.lines.map((line, i) => (i === index ? { ...line, ...next } : line)) });

  const total = value.lines.reduce((sum, line) => {
    const item = items.find((row) => row.id === line.companyItemId);
    const rate = line.rate === '' ? Number(item?.amount || 0) : Number(line.rate);
    return sum + (lineInches(line) * (Number(line.quantity) || 0) / 12) * rate;
  }, 0);
  const totalFeet = value.lines.reduce((sum, line) => sum + lineInches(line) * (Number(line.quantity) || 0) / 12, 0);

  return <FormSection step={step} title="Lengths" description="Pick the profile, then the length of one piece and how many. A full bar length takes a whole bar; a shorter piece is cut from a bar and the rest is kept as an off-cut.">
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div><Label>Company</Label>
          <select className={selectClass} value={value.companyId || ''} onChange={(event) => changeMaterial({ companyId: Number(event.target.value), color: '', gauge: '' })}>
            <option value="">Select company</option>
            {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
          </select></div>
        <div><Label>Colour</Label>
          <select className={selectClass} value={value.color} disabled={!items.length} onChange={(event) => changeMaterial({ color: event.target.value, gauge: '' })}>
            <option value="">{loading ? 'Loading…' : 'Select colour'}</option>
            {colors.map((color) => <option key={color} value={color}>{color}</option>)}
          </select></div>
        <div><Label>Gauge</Label>
          <select className={selectClass} value={value.gauge} disabled={!value.color} onChange={(event) => changeMaterial({ gauge: event.target.value })}>
            <option value="">Select gauge</option>
            {gauges.map((gauge) => <option key={gauge} value={gauge}>{gauge}</option>)}
          </select></div>
      </div>
      {error && <p role="alert" className="text-sm text-error-600">{error}</p>}
      {value.color && value.gauge && !loading && !profiles.length && <p className="text-sm text-gray-500">No profiles for this colour and gauge.</p>}

      <div className="space-y-3">
        {value.lines.map((line, index) => {
          const item = items.find((row) => row.id === line.companyItemId);
          const inches = lineInches(line);
          const rate = line.rate === '' ? Number(item?.amount || 0) : Number(line.rate);
          const feet = inches * (Number(line.quantity) || 0) / 12;
          const bar = Number(item?.barLengthFeet) || 0;
          return <div key={index} className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]">
              <div className="col-span-2 md:col-span-1"><Label>Profile</Label>
                <select className={selectClass} value={line.companyItemId || ''} disabled={!profiles.length} onChange={(event) => changeLine(index, { companyItemId: Number(event.target.value), rate: '' })}>
                  <option value="">Select profile</option>
                  {profiles.map((row) => <option key={row.id} value={row.id}>{row.profileName}{Number(row.barLengthFeet) > 0 ? ` · bar ${row.barLengthFeet} ft` : ''}</option>)}
                </select></div>
              <div><Label>Feet</Label><Input type="number" min="0" value={line.feet} onChange={(event) => changeLine(index, { feet: Number(event.target.value) })} /></div>
              <div><Label>Inches</Label><Input type="number" min="0" step={0.25} value={line.inches} onChange={(event) => changeLine(index, { inches: Number(event.target.value) })} /></div>
              <div><Label>Pieces</Label><Input type="number" min="1" value={line.quantity} onChange={(event) => changeLine(index, { quantity: Number(event.target.value) })} /></div>
              <div><Label>Rate / ft (Rs.)</Label><Input type="number" min="0" value={line.rate} placeholder={item ? String(item.amount) : ''} onChange={(event) => changeLine(index, { rate: event.target.value })} /></div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="text-gray-600 dark:text-gray-400">
                {inches > 0 && line.quantity > 0
                  ? <>{lengthText(inches)} × {line.quantity} = {Number(feet.toFixed(2))} ft{item ? <> × Rs. {rate.toLocaleString()} = <span className="font-semibold text-gray-900 dark:text-white">{money(feet * rate)}</span></> : null}</>
                  : 'Enter the length of one piece'}
                {line.rate === '' && item ? <span className="ml-2 text-xs text-gray-400">company rate</span> : null}
              </p>
              <div className="flex gap-4">
                {bar > 0 && <button type="button" className="font-medium text-brand-500 hover:text-brand-600" onClick={() => changeLine(index, { feet: bar, inches: 0 })}>Full bar ({bar} ft)</button>}
                {value.lines.length > 1 && <button type="button" className="text-error-600 hover:text-error-700" onClick={() => change({ lines: value.lines.filter((_, i) => i !== index) })}>Remove</button>}
              </div>
            </div>
          </div>;
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="text-sm font-medium text-brand-500 hover:text-brand-600" onClick={() => change({ lines: [...value.lines, emptyLengthLine()] })}>+ Add length</button>
        {totalFeet > 0 && <p className="text-sm text-gray-600 dark:text-gray-400">{Number(totalFeet.toFixed(2))} ft in all · about <span className="font-semibold text-gray-900 dark:text-white">{money(total)}</span> before charges</p>}
      </div>
    </div>
  </FormSection>;
}
