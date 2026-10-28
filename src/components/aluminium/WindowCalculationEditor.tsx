"use client";

import { WindowCalculationConfig } from '@/lib/api/aluminium';
import { DRAWINGS, PROFILE_LABELS } from './WindowDesignFields';
import Input from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import Button from '@/components/ui/button/Button';
import { addConfirmedSlidingRules, applyConfirmedCuttingRules, CONFIRMED_CUT_ALLOWANCES } from '@/lib/aluminium-cutting-rules';

export const emptyCalculationConfig = (): WindowCalculationConfig => ({ rateBasis: 'PER_FOOT', stockLengthUnit: 'ft', standardBarInches: 0, kerfInches: 0, rules: [] });
export default function WindowCalculationEditor({ value, onChange }: { value: WindowCalculationConfig; onChange: (config: WindowCalculationConfig) => void }) {
  const change = (patch: Partial<WindowCalculationConfig>) => onChange(applyConfirmedCuttingRules({ ...value, ...patch }));
  const selectClass = 'w-full rounded-lg border bg-transparent p-2 text-sm';
  return <div className="space-y-4 border-t pt-4">
    <h3 className="font-semibold">Automatic Cutting Rules</h3>
    <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">Shop rules: add 3 inches to every outer width/height cut. Subtract 0.8 inches from each pala top cut and each pala bottom cut (1.6 inches combined). Company prices are per running foot.</p>
    <Button type="button" variant="outline" onClick={() => onChange(addConfirmedSlidingRules(value))}>Apply Confirmed Two-Pala Rules</Button>
    <p className="text-sm text-gray-500">Enter your shop&apos;s verified rules once. Cut length = selected dimension × multiplier + adjustment (inches). Pala width = (window width − 2-pala width deduction) ÷ 2. Pala height = window height − pala height deduction. Add one rule for each required cut group and drawing.</p>
    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
      <div><Label>Company Price Basis</Label><Input value="Per Running Foot" disabled /></div>
      <div><Label>Stock Length Unit</Label><select className={selectClass} value={value.stockLengthUnit} onChange={(event) => change({ stockLengthUnit: event.target.value as WindowCalculationConfig['stockLengthUnit'] })}><option value="ft">Feet</option><option value="in">Inches</option><option value="mm">Millimetres</option></select></div>
      <div><Label>Standard Bar Length (inches)</Label><Input type="number" min="1" value={value.standardBarInches} onChange={(event) => change({ standardBarInches: Number(event.target.value) })} /></div>
      <div><Label>Saw Loss Per Cut (inches)</Label><Input type="number" min="0" step={0.001} value={value.kerfInches} onChange={(event) => change({ kerfInches: Number(event.target.value) })} /></div>
    </div>
    <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead><tr><th className="p-2">Drawing</th><th className="p-2">Profile Role</th><th className="p-2">Dimension</th><th className="p-2">Multiplier</th><th className="p-2">Adjustment (in)</th><th className="p-2">Cuts / Window</th><th /></tr></thead><tbody>{value.rules.map((rule, index) => {
      const update = (patch: Partial<typeof rule>) => change({ rules: value.rules.map((row, i) => i === index ? { ...row, ...patch } : row) });
      return <tr key={index}><td className="p-2"><select className={selectClass} value={rule.drawing} onChange={(event) => update({ drawing: event.target.value as typeof rule.drawing })}>{Object.entries(DRAWINGS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></td><td className="p-2"><select className={selectClass} value={rule.role} onChange={(event) => update({ role: event.target.value as typeof rule.role })}>{Object.entries(PROFILE_LABELS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></td><td className="p-2"><select className={selectClass} value={rule.axis} onChange={(event) => update({ axis: event.target.value as typeof rule.axis })}><option value="width">Window Width</option><option value="height">Window Height</option><option value="palaWidth">Pala Width</option><option value="palaHeight">Pala Height</option></select></td>{(['multiplier', 'offset', 'pieces'] as const).map((key) => <td className="p-2" key={key}><Input type="number" step={key === 'pieces' ? 1 : 0.001} disabled={key === 'offset' && CONFIRMED_CUT_ALLOWANCES[rule.role] !== undefined} value={key === 'offset' ? (CONFIRMED_CUT_ALLOWANCES[rule.role] ?? rule.offset) : rule[key]} onChange={(event) => update({ [key]: Number(event.target.value) })} /></td>)}<td><button type="button" className="text-red-600" onClick={() => change({ rules: value.rules.filter((_, i) => i !== index) })}>Remove</button></td></tr>;
    })}</tbody></table></div>
    <Button type="button" variant="outline" onClick={() => change({ rules: [...value.rules, { drawing: 'two-pala', role: 'outerWidth', axis: 'width', multiplier: 1, offset: 0, pieces: 1 }] })}>+ Add Cutting Rule</Button>
  </div>;
}
