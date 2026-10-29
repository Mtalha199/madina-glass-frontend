"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/common/PageHeader';
import Button from '@/components/ui/button/Button';
import { aluminiumApi, AluminiumWindowType } from '@/lib/api/aluminium';
import WindowCalculationEditor, { emptyCalculationConfig } from './WindowCalculationEditor';
import { applyConfirmedCuttingRules, getOuterAdjustment, getPalaAdjustments } from '@/lib/aluminium-cutting-rules';

function errorMessage(error: unknown) {
  const value = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(value) ? value.join(', ') : value || 'Unable to load or save cutting rules. Please try again.';
}

export default function WindowTypeRulesPageContent({ typeId }: { typeId: number }) {
  const [type, setType] = useState<AluminiumWindowType | null>(null);
  const [config, setConfig] = useState(emptyCalculationConfig());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let active = true;
    aluminiumApi.getWindowType(typeId).then((response) => {
      if (!active) return;
      const row: AluminiumWindowType = response?.data || response;
      setType(row); setConfig(row.calculationConfig ? applyConfirmedCuttingRules({ ...row.calculationConfig, outerAdjustmentInches: getOuterAdjustment(row.calculationConfig), ...getPalaAdjustments(row.calculationConfig) }) : emptyCalculationConfig());
    }).catch((error) => { if (active) setError(errorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [typeId]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!type || saving) return;
    setError(''); setSaved(false);
    if (!Number.isFinite(config.standardBarInches) || config.standardBarInches <= 0) { setError('Enter the standard bar length in inches before saving.'); return; }
    setSaving(true);
    try {
      const response = await aluminiumApi.updateWindowTypeRules(typeId, config);
      const row: AluminiumWindowType = response?.data || response;
      setType(row); setConfig(row.calculationConfig || emptyCalculationConfig()); setDirty(false); setSaved(true);
    } catch (error) { setError(errorMessage(error)); }
    finally { setSaving(false); }
  };

  return <div>
    <PageHeader title={type ? type.name + ' — Cutting Rules' : 'Window Cutting Rules'} subtitle="These settings apply only to this window type and are used when it is selected in a quotation."
      breadcrumbs={[{ label: 'Aluminium Setup' }, { label: 'Window Types', href: '/admin/aluminium/window-types' }, { label: type?.name || 'Cutting Rules' }]}
      action={<Link href="/admin/aluminium/window-types" onClick={(event) => { if (dirty && !window.confirm('Leave without saving these cutting rules?')) event.preventDefault(); }} className="inline-flex rounded-xl border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 dark:border-gray-700 dark:text-gray-300">Back to Window Types</Link>} />
    {loading ? <p role="status" className="p-6 text-gray-500">Loading cutting rules...</p> : <>
      {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-600">{error}</p>}
      {saved && <p role="status" className="mb-5 rounded-xl bg-green-50 p-4 text-sm text-green-700">Cutting rules saved for {type?.name}. New calculations for this type will use these rules.</p>}
      {type && <form onSubmit={(event) => void save(event)}>
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/5"><p className="text-sm text-gray-500">Window Type</p><p className="mt-1 text-lg font-semibold dark:text-white">{type.name}</p></div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/5"><p className="text-sm text-gray-500">Cutting Rules</p><p className="mt-1 text-lg font-semibold dark:text-white">{config.rules.length + [config.outerAdjustmentInches, config.palaHeightAdjustmentInches, config.palaWidthAdjustmentInches].filter((value) => value !== undefined).length}</p></div>
          <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/5"><p className="text-sm text-gray-500">Changes</p><p className="mt-1 text-lg font-semibold dark:text-white">{dirty ? 'Not saved yet' : 'Up to date'}</p></div>
        </div>
        <fieldset disabled={saving} className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/5 sm:p-7">
          <WindowCalculationEditor value={config} onChange={(next) => { setConfig(next); setDirty(true); setSaved(false); }} />
        </fieldset>
        <div className="sticky bottom-4 mt-6 flex items-center justify-between gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-lg dark:border-gray-800 dark:bg-gray-900"><p className="text-sm text-gray-500">Saving rules for <strong>{type.name}</strong></p><Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Cutting Rules'}</Button></div>
      </form>}
    </>}
  </div>;
}
