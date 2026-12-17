"use client";

import { ProfileRole, WindowCalculationConfig } from '@/lib/api/aluminium';
import { DRAWINGS, PROFILE_LABELS } from './WindowDesignFields';
import Input from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import Button from '@/components/ui/button/Button';
import { addConfirmedSlidingRules, applyConfirmedCuttingRules, getOuterAdjustment, getPalaAdjustments } from '@/lib/aluminium-cutting-rules';

export const emptyCalculationConfig = (): WindowCalculationConfig => ({ outerAdjustmentInches: 3, palaHeightAdjustmentInches: -1.6, palaWidthAdjustmentInches: -3.05, rateBasis: 'PER_FOOT', stockLengthUnit: 'ft', kerfInches: 0, rules: [] });
type Rule = WindowCalculationConfig['rules'][number];
const DIMENSIONS: Record<Rule['axis'], string> = { width: 'Window Width', height: 'Window Height', palaWidth: 'Pala Width', palaHeight: 'Pala Height', jaliWidth: 'Jali Width', jaliHeight: 'Jali Height' };
const GROUPS = [
  { key: 'inner', title: 'Additional Profiles / Other Layouts', note: 'Optional divider, extra profiles and rules for non-sliding layouts.', role: 'divider', axis: 'height', adjustment: 0 },
] as const;
// jaliTop/jaliSide are sized automatically from the pala, never by a rule.
const groupFor = (role: ProfileRole) => role.startsWith('outer') ? 'outer' : role === 'jali' ? 'jali' : role === 'jaliTop' || role === 'jaliSide' ? 'auto' : 'inner';

export default function WindowCalculationEditor({ value, onChange }: { value: WindowCalculationConfig; onChange: (config: WindowCalculationConfig) => void }) {
  const change = (patch: Partial<WindowCalculationConfig>) => onChange(applyConfirmedCuttingRules({ ...value, ...patch }));
  const selectClass = 'h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white';
  const addRule = (rule: Rule) => change({ rules: [...value.rules, rule] });
  const outerAdjustment = getOuterAdjustment(value);
  const palaAdjustments = getPalaAdjustments(value);
  // Shown in the shop's words. Stored as offsets: pala height + offset, and
  // pala width = width ÷ 2 + offset, so minus width 2 pala = −2 × offset.
  const palaMinusHeight = Number((-palaAdjustments.palaHeightAdjustmentInches).toFixed(4)) || 0;
  const minusWidth2Pala = Number((-2 * palaAdjustments.palaWidthAdjustmentInches).toFixed(4)) || 0;

  return <div className="space-y-7">
    <section>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div><h2 className="text-xl font-semibold dark:text-white">Shop Settings</h2><p className="mt-1 text-sm text-gray-500">Lengths, saw loss and pricing for this window type.</p></div>
        <Button type="button" variant="outline" onClick={() => onChange(addConfirmedSlidingRules(value))}>Load Two-Pala Starter Rules</Button>
      </div>
      <div className="grid grid-cols-1 gap-4 rounded-xl bg-gray-50 p-4 dark:bg-white/5 md:grid-cols-2 xl:grid-cols-3">
        <div><Label>Company Price Basis</Label><Input value="Per Running Foot" disabled /></div>
        <div><Label>Stock Length Unit</Label><select className={selectClass} value={value.stockLengthUnit} onChange={(event) => change({ stockLengthUnit: event.target.value as WindowCalculationConfig['stockLengthUnit'] })}><option value="ft">Feet</option><option value="in">Inches</option><option value="mm">Millimetres</option></select></div>
        <div><Label>Saw Loss Per Cut (inches)</Label><Input type="number" min="0" step={0.001} value={value.kerfInches} onChange={(event) => change({ kerfInches: Number(event.target.value) })} /><p className="mt-1 text-xs text-gray-500">Aluminium lost to the saw blade on each cut (e.g. 0.125 = ⅛ inch). Affects bars needed, not the price.</p></div>
      </div>
    </section>
    <section className="space-y-4 rounded-xl border border-brand-200 bg-brand-50/30 p-5 dark:border-brand-500/30 dark:bg-brand-500/5">
      <div><h3 className="text-lg font-semibold dark:text-white">Plus / Minus for This Window Type</h3><p className="mt-1 text-sm text-gray-500">Used automatically on every quotation of this window type. Staff only enter width and height.</p></div>
      <div className="grid gap-4 md:grid-cols-3">
        <div><Label>Outer Plus — Charged, Every Side (inches)</Label><Input type="number" step={0.001} value={outerAdjustment} onChange={(event) => change({ outerAdjustmentInches: Number(event.target.value) })} /></div>
        <div><Label>Pala Minus Height (inches)</Label><Input type="number" step={0.001} value={palaMinusHeight} onChange={(event) => change({ palaHeightAdjustmentInches: -Number(event.target.value) })} /></div>
        <div><Label>Minus Width 2 Pala (inches)</Label><Input type="number" step={0.001} value={minusWidth2Pala} onChange={(event) => change({ palaWidthAdjustmentInches: -Number(event.target.value) / 2 })} /></div>
      </div>
      <div className="rounded-lg bg-white p-3 text-sm text-gray-600 dark:bg-white/5 dark:text-gray-400">
        <p>Outer top &amp; bottom cut = width · Outer left &amp; right cut = height (1 piece each) · each outer piece is charged +{outerAdjustment}</p>
        <p>Pala left &amp; right = height − {palaMinusHeight} (4 pieces) · Pala top &amp; bottom = (width − {minusWidth2Pala}) ÷ 2 (4 pieces)</p>
        <p className="mt-1 text-xs text-gray-500">Example 48 × 60: outer cut 48 &amp; 60, charged {48 + outerAdjustment} &amp; {60 + outerAdjustment}, pala sides {Number((60 - palaMinusHeight).toFixed(3))}, pala top/bottom {Number(((48 - minusWidth2Pala) / 2).toFixed(3))}.</p>
      </div>
    </section>
    <details className="rounded-xl border border-gray-200 p-4 text-sm dark:border-gray-700">
      <summary className="cursor-pointer font-medium dark:text-white">How the cutting formulas work</summary>
      <div className="mt-3 space-y-2 text-gray-500">
        <p>Outer plus is added to every outer side. A negative value subtracts instead.</p>
        <p>Two-pala sliding: pala height = window height − pala minus height. Pala width = (window width − minus width 2 pala) ÷ 2.</p>
        <p>Jali width/height = window width/height − the matching jali deduction. Older quotations retain their previous total two-pala width deduction.</p>
        <p>The starter uses the shop&apos;s two-pala rule: outer plus 3, pala minus height 1.6, minus width 2 pala 6.1. Every value can be edited.</p>
      </div>
    </details>
    {GROUPS.map((group) => {
      const rules = value.rules.map((rule, index) => ({ rule, index })).filter(({ rule }) => groupFor(rule.role) === group.key);
      return <section key={group.key} className="space-y-4 border-t border-gray-100 pt-6 dark:border-gray-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="text-lg font-semibold dark:text-white">{group.title} <span className="ml-2 rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-500 dark:bg-gray-800">{rules.length}</span></h3><p className="mt-1 text-sm text-gray-500">{group.note}</p></div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => addRule({ drawing: 'two-pala', role: group.role, axis: group.axis, multiplier: 1, offset: group.adjustment, pieces: 1 })}>+ Add Pala / Divider Rule</Button>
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
