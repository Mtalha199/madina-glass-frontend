"use client";

import { ProfileRole, WindowCalculationConfig } from '@/lib/api/aluminium';
import { DRAWINGS, PROFILE_LABELS } from './WindowDesignFields';
import Input from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import Button from '@/components/ui/button/Button';
import { addConfirmedSlidingRules, applyConfirmedCuttingRules, getOuterAdjustment, getPalaAdjustments } from '@/lib/aluminium-cutting-rules';

export const emptyCalculationConfig = (): WindowCalculationConfig => ({ outerAdjustmentInches: 3, palaHeightAdjustmentInches: 0, palaWidthAdjustmentInches: -0.8, rateBasis: 'PER_FOOT', stockLengthUnit: 'ft', standardBarInches: 0, kerfInches: 0, rules: [] });
type Rule = WindowCalculationConfig['rules'][number];
const DIMENSIONS: Record<Rule['axis'], string> = { width: 'Window Width', height: 'Window Height', palaWidth: 'Pala Width', palaHeight: 'Pala Height', jaliWidth: 'Jali Width', jaliHeight: 'Jali Height' };
const GROUPS = [
  { key: 'inner', title: 'Additional Profiles / Other Layouts', note: 'Optional divider, extra profiles and rules for non-sliding layouts.', role: 'divider', axis: 'height', adjustment: 0 },
  { key: 'jali', title: 'Jali', note: 'Use Jali Width or Jali Height to apply the quotation jali deductions.', role: 'jali', axis: 'jaliWidth', adjustment: 0 },
] as const;
const groupFor = (role: ProfileRole) => role.startsWith('outer') ? 'outer' : role === 'jali' ? 'jali' : 'inner';

export default function WindowCalculationEditor({ value, onChange }: { value: WindowCalculationConfig; onChange: (config: WindowCalculationConfig) => void }) {
  const change = (patch: Partial<WindowCalculationConfig>) => onChange(applyConfirmedCuttingRules({ ...value, ...patch }));
  const selectClass = 'h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white';
  const addRule = (rule: Rule) => change({ rules: [...value.rules, rule] });
  const outerAdjustment = getOuterAdjustment(value);
  const palaAdjustments = getPalaAdjustments(value);

  return <div className="space-y-7">
    <section>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div><h2 className="text-xl font-semibold dark:text-white">Shop Settings</h2><p className="mt-1 text-sm text-gray-500">Lengths, saw loss and pricing for this window type.</p></div>
        <Button type="button" variant="outline" onClick={() => onChange(addConfirmedSlidingRules(value))}>Load Two-Pala Starter Rules</Button>
      </div>
      <div className="grid grid-cols-1 gap-4 rounded-xl bg-gray-50 p-4 dark:bg-white/5 md:grid-cols-2 xl:grid-cols-4">
        <div><Label>Company Price Basis</Label><Input value="Per Running Foot" disabled /></div>
        <div><Label>Stock Length Unit</Label><select className={selectClass} value={value.stockLengthUnit} onChange={(event) => change({ stockLengthUnit: event.target.value as WindowCalculationConfig['stockLengthUnit'] })}><option value="ft">Feet</option><option value="in">Inches</option><option value="mm">Millimetres</option></select></div>
        <div><Label>Standard Bar Length (inches)</Label><Input type="number" min="1" value={value.standardBarInches} onChange={(event) => change({ standardBarInches: Number(event.target.value) })} /></div>
        <div><Label>Saw Loss Per Cut (inches)</Label><Input type="number" min="0" step={0.001} value={value.kerfInches} onChange={(event) => change({ kerfInches: Number(event.target.value) })} /></div>
      </div>
    </section>
    <section className="space-y-4 rounded-xl border border-brand-200 bg-brand-50/30 p-5 dark:border-brand-500/30 dark:bg-brand-500/5">
      <div><h3 className="text-lg font-semibold dark:text-white">Outer Frame — One Shared Rule</h3><p className="mt-1 text-sm text-gray-500">Set the addition or subtraction once. The same value applies to Left, Right, Top and Bottom.</p></div>
      <div className="max-w-md"><Label>Outer Plus / Minus (inches)</Label><div className="grid grid-cols-2 gap-3">
        <select aria-label="Outer adjustment direction" className={selectClass} value={outerAdjustment < 0 || Object.is(outerAdjustment, -0) ? 'subtract' : 'add'} onChange={(event) => change({ outerAdjustmentInches: (event.target.value === 'subtract' ? -1 : 1) * Math.abs(outerAdjustment) })}><option value="add">Add (+)</option><option value="subtract">Subtract (−)</option></select>
        <Input type="number" min="0" step={0.001} value={Math.abs(outerAdjustment)} onChange={(event) => change({ outerAdjustmentInches: (outerAdjustment < 0 || Object.is(outerAdjustment, -0) ? -1 : 1) * Math.abs(Number(event.target.value)) })} />
      </div></div>
      <p className="text-sm text-gray-600 dark:text-gray-400">Top & Bottom: width {outerAdjustment < 0 ? '−' : '+'} {Math.abs(outerAdjustment)} inches. Left & Right: height {outerAdjustment < 0 ? '−' : '+'} {Math.abs(outerAdjustment)} inches. One piece per side, multiplied by quotation quantity.</p>
    </section>
    <section className="space-y-4 rounded-xl border border-gray-200 p-5 dark:border-gray-700">
      <div><h3 className="text-lg font-semibold dark:text-white">Sliding Pala — Two Shared Rules</h3><p className="mt-1 text-sm text-gray-500">Height applies to Left & Right. Width applies to Top & Bottom. Two palas are calculated per sliding window.</p></div>
      <div className="grid gap-4 md:grid-cols-2">{(['palaHeightAdjustmentInches', 'palaWidthAdjustmentInches'] as const).map((key) => {
        const adjustment = palaAdjustments[key];
        const negative = adjustment < 0 || Object.is(adjustment, -0);
        return <div key={key}><Label>Pala {key === 'palaHeightAdjustmentInches' ? 'Height' : 'Width'} Plus / Minus (inches)</Label><div className="grid grid-cols-2 gap-3">
          <select aria-label={key + ' direction'} className={selectClass} value={negative ? 'subtract' : 'add'} onChange={(event) => change({ [key]: (event.target.value === 'subtract' ? -1 : 1) * Math.abs(adjustment) })}><option value="add">Add (+)</option><option value="subtract">Subtract (−)</option></select>
          <Input type="number" min="0" step={0.001} value={Math.abs(adjustment)} onChange={(event) => change({ [key]: (negative ? -1 : 1) * Math.abs(Number(event.target.value)) })} />
        </div></div>;
      })}</div>
      <p className="text-sm text-gray-500">Vertical cut = window height + height adjustment. Horizontal cut = window width ÷ 2 + width adjustment. Enter a subtraction to make the cut smaller.</p>
    </section>
    <details className="rounded-xl border border-gray-200 p-4 text-sm dark:border-gray-700">
      <summary className="cursor-pointer font-medium dark:text-white">How the cutting formulas work</summary>
      <div className="mt-3 space-y-2 text-gray-500">
        <p>Cut length = selected dimension × multiplier + adjustment. Use a positive adjustment to add inches, or a negative adjustment to subtract inches.</p>
        <p>Sliding pala width = window width ÷ 2 + width adjustment. Sliding pala height = window height + height adjustment.</p>
        <p>Jali width/height = window width/height − the matching jali deduction. Older quotations retain their previous total two-pala width deduction.</p>
        <p>The starter uses +3 inches for each outer side and −0.8 inches for each pala top/bottom cut. Pala Left and Right start at zero adjustment; set your shop values. You can edit every value. Only configured roles are included in the quotation calculation.</p>
      </div>
    </details>
    {GROUPS.map((group) => {
      const rules = value.rules.map((rule, index) => ({ rule, index })).filter(({ rule }) => groupFor(rule.role) === group.key);
      return <section key={group.key} className="space-y-4 border-t border-gray-100 pt-6 dark:border-gray-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="text-lg font-semibold dark:text-white">{group.title} <span className="ml-2 rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-500 dark:bg-gray-800">{rules.length}</span></h3><p className="mt-1 text-sm text-gray-500">{group.note}</p></div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => addRule({ drawing: 'two-pala', role: group.role, axis: group.axis, multiplier: 1, offset: group.adjustment, pieces: 1 })}>+ Add {group.key === 'jali' ? 'Jali' : 'Pala / Divider'} Rule</Button>
          </div>
        </div>
        {!rules.length && <div className="rounded-xl border border-dashed border-gray-300 p-5 text-sm text-gray-500 dark:border-gray-700">No {group.title.toLowerCase()} rules yet. Add the cuts needed for this window type.</div>}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">{rules.map(({ rule, index }) => {
          const update = (patch: Partial<Rule>) => change({ rules: value.rules.map((row, i) => i === index ? { ...row, ...patch } : row) });
          const roles = (Object.keys(PROFILE_LABELS) as ProfileRole[]).filter((role) => groupFor(role) === group.key && (!['outerWidth', 'outerHeight'].includes(role) || role === rule.role) && (rule.drawing !== 'two-pala' || !['palaTop', 'palaBottom', 'palaLeft', 'palaRight'].includes(role)));
          return <div key={index} className="rounded-xl border border-gray-200 p-5 dark:border-gray-700">
            <div className="mb-4 flex items-center justify-between gap-3"><h4 className="font-semibold dark:text-white">{PROFILE_LABELS[rule.role]}</h4><button type="button" aria-label={'Remove ' + PROFILE_LABELS[rule.role] + ' rule'} className="text-sm text-red-600 hover:text-red-700" onClick={() => change({ rules: value.rules.filter((_, i) => i !== index) })}>Remove</button></div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div><Label>Drawing Layout</Label><select className={selectClass} value={rule.drawing} onChange={(event) => update({ drawing: event.target.value as Rule['drawing'] })}>{Object.entries(DRAWINGS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></div>
              <div><Label>Profile Role</Label><select className={selectClass} value={rule.role} onChange={(event) => update({ role: event.target.value as Rule['role'] })}>{roles.map((role) => <option key={role} value={role}>{PROFILE_LABELS[role]}</option>)}</select></div>
              <div><Label>Use Dimension</Label><select className={selectClass} value={rule.axis} onChange={(event) => update({ axis: event.target.value as Rule['axis'] })}>{Object.entries(DIMENSIONS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></div>
              <div><Label>Cuts Per Window</Label><Input type="number" min="1" step={1} value={rule.pieces} onChange={(event) => update({ pieces: Number(event.target.value) })} /></div>
              <div><Label>Dimension Multiplier</Label><Input type="number" min="0.001" step={0.001} value={rule.multiplier} onChange={(event) => update({ multiplier: Number(event.target.value) })} /></div>
              <div><Label>Adjustment (inches)</Label><div className="grid grid-cols-2 gap-2">
                <select aria-label={'Adjustment direction for ' + PROFILE_LABELS[rule.role]} className={selectClass} value={rule.offset < 0 || Object.is(rule.offset, -0) ? 'subtract' : 'add'} onChange={(event) => update({ offset: (event.target.value === 'subtract' ? -1 : 1) * Math.abs(rule.offset) })}><option value="add">Add (+)</option><option value="subtract">Subtract (−)</option></select>
                <Input type="number" min="0" step={0.001} value={Math.abs(rule.offset)} onChange={(event) => update({ offset: (rule.offset < 0 || Object.is(rule.offset, -0) ? -1 : 1) * Math.abs(Number(event.target.value)) })} />
              </div><p className="mt-1 text-xs text-gray-500">Choose Add or Subtract, then enter the inches.</p></div>
            </div>
            <p className="mt-4 rounded-lg bg-gray-50 p-3 text-xs text-gray-600 dark:bg-white/5 dark:text-gray-400">{DIMENSIONS[rule.axis]} × {rule.multiplier} {rule.offset < 0 ? '−' : '+'} {Math.abs(rule.offset)} inches · {rule.pieces} cuts per window</p>
          </div>;
        })}</div>
      </section>;
    })}
  </div>;
}
