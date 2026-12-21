"use client";

import { useEffect, useId, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import Button from '@/components/ui/button/Button';
import Input from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import Link from 'next/link';
import { aluminiumApi, AluminiumStockEntry, AluminiumWindowType, QuotationSettings } from '@/lib/api/aluminium';
import { customersApi } from '@/lib/api/customer';
import WindowDesignFields, { emptyDesign, FormSection, selectClass, WindowDesign } from './WindowDesignFields';
import WindowCuttingResult from './WindowCuttingResult';
import { getOuterAdjustment } from '@/lib/aluminium-cutting-rules';
import LengthSaleFields, { emptyLengthSale, lineInches, splitInches, type LengthSale } from './LengthSaleFields';

type MaterialLine = { stockEntryId: string; quantity: number };
type QuotePayload = {
  fulfillment?: { confirmedWithShortage: boolean; pendingStock: Array<{ profileName: string; missing: number }> };
  design?: WindowDesign;
  cuttingPlan?: Array<{ profileName: string; stockEntryId: number | null; lengthInches: number; remainingInches: number; shortageReason?: string; minimumPurchaseLengthInches?: number; cuts: Array<{ role: string; lengthInches: number; actualLengthInches?: number; billingLengthInches?: number }> }>;
  customerId: number; customerName: string; customerPhone: string; customerAddress: string;
  windowTypeId: number | null; windowType?: string; width: number; height: number; dimensionUnit: string;
  /** Profiles sold by length, with no window. */
  saleType?: 'LENGTHS';
  lengths?: Array<{ companyItemId: number; companyId?: number; profileName: string; thickness?: string; finish?: string; companyName?: string; lengthInches: number; quantity: number; rate: number; feet: number; value: number; companyRate?: number }>;
  discount: number; discountPercent?: number | null; carriage: number; paidAmount: number; remarks: string;
  hardware?: number; labour?: number; rent?: number; glassRate?: number; glassSqft?: number; glassCharge?: number;
  billValue: number; subtotal: number; balance: number;
  items: Array<{ stockEntryId: number; quantity: number; rate: number; value: number; type: string; length: string; thickness?: string; finish?: string; available: number; shortage: number }>;
};
export type AluminiumQuotation = { id: number; quotationNumber: string; convertedInvoiceId: number | null; payload: QuotePayload; createdAt?: string; updatedAt?: string };
// Settings give materials and profiles only. Cutting plus/minus is left
// unset so it comes from the selected window type's rules.
type Mode = 'WINDOWS' | 'LENGTHS';
/** A saved length sale back into the form, keeping its quoted rates. */
const lengthSaleFromSaved = (lines: NonNullable<QuotePayload['lengths']>): LengthSale => ({
  companyId: lines[0]?.companyId || 0, color: lines[0]?.finish || '', gauge: lines[0]?.thickness || '',
  lines: lines.map((line) => ({ companyItemId: line.companyItemId, ...splitInches(line.lengthInches), quantity: line.quantity, rate: String(line.rate) })),
});
const designFromSettings = (settings: QuotationSettings): WindowDesign => ({
  ...emptyDesign(),
  companyId: settings.companyId || 0,
  aluminiumColor: settings.aluminiumColor, colorCode: settings.colorCode, aluminiumGauge: settings.aluminiumGauge,
  glassColor: settings.glassColor, glassGauge: settings.glassGauge, glass2Color: settings.glass2Color, glass2Gauge: settings.glass2Gauge,
  pricingSize: settings.pricingSize,
  profiles: { ...settings.profiles },
});
const money = (value: number) =>`Rs. ${Number(value || 0).toLocaleString()}`;
const sqftText = (value: number) => Number(value.toFixed(2)).toLocaleString();
const round2 = (value: number) => Math.round((Number(value) || 0) * 100) / 100;
const percentText = (value: number) => `${Number(round2(value).toFixed(2))}%`;
/** Discount % of a saved quotation; older drafts saved a rupee discount instead. */
const savedPercent = (data: QuotePayload) => data.discountPercent ?? (data.discount > 0 && data.subtotal > 0 ? round2(data.discount / data.subtotal * 100) : 0);
/** Same sum as the server: the % comes off the aluminium only. */
const withDiscount = (quote: QuotePayload, percent: number): QuotePayload => {
  const discount = round2(quote.subtotal * percent / 100);
  const billValue = round2(quote.billValue + quote.discount - discount);
  return { ...quote, discountPercent: percent, discount, billValue, balance: round2(billValue - quote.paidAmount) };
};
const defaults = () => ({ customerId: '', customerName: '', customerPhone: '', customerAddress: '', windowTypeId: '', width: 0, height: 0, dimensionUnit: 'in', discountPercent: 0, carriage: 0, paidAmount: 0, remarks: '', hardware: 0, labour: 0, glassRate: 0, rent: 0 });
const message = (error: unknown) => {
  const value = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(value) ? value.join(', ') : value || 'Unable to complete this action. Please try again.';
};

export default function QuotationForm({ isOpen, quotation, stockEntries, windowTypes, onClose, onSaved }: {
  isOpen: boolean; quotation: AluminiumQuotation | null; stockEntries: AluminiumStockEntry[];
  windowTypes: AluminiumWindowType[]; onClose: () => void; onSaved: (invoiceId?: number) => Promise<void>;
}) {
  const [customers, setCustomers] = useState<Array<{ id: number; name: string; phone: string; address?: string }>>([]);
  const [form, setForm] = useState(defaults());
  const [design, setDesign] = useState<WindowDesign>(emptyDesign());
  const [mode, setMode] = useState<Mode>('WINDOWS');
  const [lengthSale, setLengthSale] = useState<LengthSale>(emptyLengthSale());
  const lengthMode = mode === 'LENGTHS';
  const designMode = !lengthMode && (!quotation || Boolean(quotation.payload.design));
  const [lines, setLines] = useState<MaterialLine[]>([{ stockEntryId: '', quantity: 1 }]);
  const [preview, setPreview] = useState<QuotePayload | null>(null);
  const [savedId, setSavedId] = useState<number | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const customerListId = useId();
  const [customerQuery, setCustomerQuery] = useState('');
  const [customersLoading, setCustomersLoading] = useState(false);
  const [settings, setSettings] = useState<QuotationSettings | null>(null);
  const defaultsApplied = Boolean(settings) && !quotation;
  const customerLabel = (row: { id: number; name: string; phone: string }) => `${row.name} — ${row.phone} (#${row.id})`;

  useEffect(() => {
    if (!isOpen) return;
    setError(''); setPreview(null); setSavedId(quotation?.id);
    const data = quotation?.payload;
    setDesign(data?.design || emptyDesign());
    setMode(data?.saleType === 'LENGTHS' ? 'LENGTHS' : 'WINDOWS');
    setLengthSale(data?.lengths?.length ? lengthSaleFromSaved(data.lengths) : emptyLengthSale());
    setCustomerQuery(data ? customerLabel({ id: data.customerId, name: data.customerName, phone: data.customerPhone }) : '');
    setForm(data ? { customerId: String(data.customerId), customerName: data.customerName, customerPhone: data.customerPhone, customerAddress: data.customerAddress, windowTypeId: data.windowTypeId ? String(data.windowTypeId) : '', width: data.width, height: data.height, dimensionUnit: data.dimensionUnit,
      discountPercent: savedPercent(data), carriage: data.carriage, paidAmount: data.paidAmount, remarks: data.remarks,
      hardware: data.hardware || 0, labour: data.labour || 0, glassRate: data.glassRate || 0, rent: data.rent || 0 } : defaults());
    setLines(data ? data.items.map((item) => ({ stockEntryId: String(item.stockEntryId), quantity: item.quantity })) : [{ stockEntryId: '', quantity: 1 }]);
    let cancelled = false;
    setSettings(null);
    // New quotations start from the shop's saved Quotation Settings so staff
    // only need to enter sizes. Saved quotations keep their own values.
    if (!quotation) aluminiumApi.getQuotationSettings().then((saved) => {
      if (cancelled || !saved) return;
      setDesign(designFromSettings(saved));
      setLengthSale((current) => ({ ...current, companyId: saved.companyId || current.companyId, color: saved.aluminiumColor || current.color, gauge: saved.aluminiumGauge || current.gauge }));
      if (saved.windowTypeId && windowTypes.some((type) => type.id === saved.windowTypeId)) setForm((current) => ({ ...current, windowTypeId: String(saved.windowTypeId) }));
      setSettings(saved);
    }).catch(() => undefined);
    setCustomersLoading(true);
    customersApi.getCustomers().then((res) => { if (!cancelled) setCustomers(res?.data || res || []); })
      .catch((error) => { if (!cancelled) setError(message(error)); })
      .finally(() => { if (!cancelled) setCustomersLoading(false); });
    return () => { cancelled = true; };
    // windowTypes is read once per open; reloading it must not reset the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, quotation]);

  const payload = () => {
    if (lengthMode) {
      if (!form.customerId && (!form.customerName.trim() || !form.customerPhone.trim())) throw new Error('Select an existing customer or enter a new name and phone.');
      if (lengthSale.lines.some((line) => !line.companyItemId || lineInches(line) <= 0 || !Number.isInteger(line.quantity) || line.quantity <= 0 || (line.rate !== '' && !(Number(line.rate) >= 0)))) {
        throw new Error('For every length pick a profile, enter the length of one piece and a whole number of pieces.');
      }
      const customer = customers.find((row) => row.id === Number(form.customerId));
      return { customerId: form.customerId ? Number(form.customerId) : undefined, invoiceType: 'CUSTOMER',
        customerName: customer?.name || form.customerName.trim(), customerPhone: customer?.phone || form.customerPhone.trim(), customerAddress: customer?.address || form.customerAddress.trim(),
        discountPercent: form.discountPercent, carriage: form.carriage, paidAmount: form.paidAmount, remarks: form.remarks,
        hardware: form.hardware, labour: form.labour, rent: form.rent, glassRate: 0, items: [],
        lengths: lengthSale.lines.map((line) => ({ companyItemId: line.companyItemId, lengthInches: Number(lineInches(line).toFixed(4)), quantity: line.quantity, ...(line.rate === '' ? {} : { rate: Number(line.rate) }) })) };
    }
    if ((!form.customerId && (!form.customerName.trim() || !form.customerPhone.trim())) || !form.windowTypeId ||
      (designMode ? (!design.companyId || !design.aluminiumColor || !design.aluminiumGauge || !design.drawings.length || design.drawings.some((row) => row.width <= 0 || row.height <= 0 || !Number.isInteger(row.quantity) || row.quantity <= 0))
        : (form.width <= 0 || form.height <= 0 || !lines.length || lines.some((line) => !line.stockEntryId || !Number.isInteger(line.quantity) || line.quantity <= 0)))) {
      throw new Error('Select an existing customer or enter a new name and phone, then enter window type, dimensions and whole stock pieces.');
    }
    const customer = customers.find((row) => row.id === Number(form.customerId));
    return { ...form, customerId: form.customerId ? Number(form.customerId) : undefined, windowTypeId: Number(form.windowTypeId), invoiceType: 'CUSTOMER',
      customerName: customer?.name || form.customerName.trim(), customerPhone: customer?.phone || form.customerPhone.trim(), customerAddress: customer?.address || form.customerAddress.trim(),
      ...(designMode ? { design: { ...design, outerAdjustmentInches: design.outerAdjustmentInches ?? getOuterAdjustment(windowTypes.find((type) => type.id === Number(form.windowTypeId))?.calculationConfig) }, width: design.drawings[0].width, height: design.drawings[0].height, dimensionUnit: 'in' } : {}),
      items: lines.map((line) => ({ stockEntryId: Number(line.stockEntryId), quantity: line.quantity, type: '', length: '', rate: 0 })) };
  };

  const run = async (action: 'preview' | 'save' | 'convert') => {
    setBusy(true); setError('');
    try {
      const data = payload();
      const response = await aluminiumApi.previewQuotation(data);
      const result: QuotePayload = response?.data || response;
      setPreview(result);
      if (action === 'preview') return;
      const hasShortage = result.items.some((item) => item.shortage > 0);
      if (action === 'convert' && hasShortage && !window.confirm('Some aluminium pieces are not in stock. Continue with the full quotation value? Only available stock will be deducted; missing pieces will be marked for purchase.')) return;
      const savedResponse = await aluminiumApi.saveQuotation(data, savedId);
      const saved = savedResponse?.data || savedResponse;
      setSavedId(Number(saved.id));
      if (action === 'convert') {
        const converted = await aluminiumApi.convertQuotation(Number(saved.id), hasShortage);
        await onSaved(Number((converted?.data || converted).id));
      } else await onSaved();
      onClose();
    } catch (error) {
      setError(error instanceof Error && !(error as { response?: unknown }).response ? error.message : message(error));
    } finally { setBusy(false); }
  };

  const change = (next: Partial<ReturnType<typeof defaults>>) => {
    // A different window type is cut differently: drop any per-quotation
    // override so the new type's own plus/minus rules apply.
    if (next.windowTypeId !== undefined && next.windowTypeId !== form.windowTypeId) setDesign((current) => ({ ...current, outerAdjustmentInches: undefined, palaHeightAdjustmentInches: undefined, palaWidthAdjustmentInches: undefined }));
    setForm((current) => ({ ...current, ...next })); setPreview(null);
  };
  // The discount only changes the totals, so the estimate stays and updates at once.
  const discountValid = Number.isFinite(form.discountPercent) && form.discountPercent >= 0 && form.discountPercent <= 100;
  const changeDiscount = (percent: number) => {
    setForm((current) => ({ ...current, discountPercent: percent }));
    setPreview((current) => current && Number.isFinite(percent) && percent >= 0 && percent <= 100 ? withDiscount(current, percent) : null);
  };
  const selectOrTypeCustomer = (value: string) => {
    setCustomerQuery(value);
    const selected = customers.find((row) => customerLabel(row) === value);
    change(selected ? { customerId: String(selected.id), customerName: selected.name, customerPhone: selected.phone, customerAddress: selected.address || '' }
      : { customerId: '', customerName: value, ...(form.customerId ? { customerPhone: '', customerAddress: '' } : {}) });
  };
  const options = stockEntries.filter((entry) => Number(entry.remainingQuantity) > 0 || lines.some((line) => line.stockEntryId === String(entry.id)));
  const windowType = windowTypes.find((type) => type.id === Number(form.windowTypeId));
  const windowCount = designMode ? design.drawings.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0) : 0;
  const shortBars = preview ? preview.items.filter((item) => item.shortage > 0).length : 0;
  // Windows and length sales are cut from bars and priced per foot; older quotations list whole pieces.
  const byFeet = Boolean(preview?.design || preview?.saleType === 'LENGTHS');
  const lengthPieces = lengthSale.lines.reduce((sum, line) => sum + (Number(line.quantity) || 0), 0);
  const chargedFeet = preview?.cuttingPlan ? preview.cuttingPlan.reduce((sum, bin) => sum + bin.cuts.reduce((length, cut) => length + (cut.billingLengthInches ?? cut.lengthInches), 0), 0) / 12 : 0;
  // One row per profile instead of one per bar, for a readable estimate.
  const materialRows = preview ? (byFeet ? Object.values(preview.items.reduce<Record<string, { name: string; bars: number; feet: number; rate: number; value: number; short: number }>>((rows, item) => {
    const key = `${item.type}|${item.thickness}|${item.finish}|${item.rate}`;
    const row = rows[key] || (rows[key] = { name: [item.type, item.thickness, item.finish].filter(Boolean).join(' · '), bars: 0, feet: 0, rate: item.rate, value: 0, short: 0 });
    row.bars += 1; row.feet += Number(item.quantity) || 0; row.value += Number(item.value) || 0; row.short += item.shortage ? 1 : 0;
    return rows;
  }, {})) : preview.items.map((item) => ({ name: [item.type, item.thickness, item.finish].filter(Boolean).join(' · '), bars: item.quantity, feet: 0, rate: item.rate, value: item.value, short: item.shortage }))) : [];
  // Glass is charged on the windows' area, the same way the server works it out.
  const glassSqft = designMode ? design.drawings.reduce((sum, row) => sum + ((Number(row.width) || 0) * (Number(row.height) || 0) / 144) * (Number(row.quantity) || 0), 0) : 0;
  const glassCharge = Math.round(glassSqft * Number(form.glassRate || 0) * 100) / 100;
  const status = quotation?.convertedInvoiceId ? 'Confirmed' : quotation ? 'Draft' : 'New';
  const windowTypeField = <div className="max-w-md"><Label>Window / Door Type</Label><select className={selectClass} value={form.windowTypeId} onChange={(event) => change({ windowTypeId: event.target.value })}><option value="">Select type</option>{windowTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select></div>;
  const summaryRow = (label: string, value: string, strong = false) => <div className={`flex items-center justify-between ${strong ? 'text-base font-semibold text-gray-900 dark:text-white' : 'text-sm text-gray-600 dark:text-gray-400'}`}><span>{label}</span><span>{value}</span></div>;

  return <Modal isOpen={isOpen} onClose={() => { if (!busy) onClose(); }} className="m-4 max-w-[1400px]">
    <div className="flex max-h-[94vh] flex-col overflow-hidden rounded-3xl bg-gray-50 dark:bg-gray-900">
      <header className="border-b border-gray-200 bg-white px-6 py-5 pr-20 dark:border-gray-800 dark:bg-gray-900">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{quotation ? `Quotation ${quotation.quotationNumber}` : 'New Aluminium Quotation'}</h2>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${status === 'Draft' ? 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300' : 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'}`}>{status}</span>
        </div>
        {!quotation && <div role="tablist" aria-label="What are you quoting?" className="mt-3 inline-flex rounded-lg bg-gray-100 p-1 dark:bg-white/5">
          {([['WINDOWS', 'Windows & doors'], ['LENGTHS', 'Length sale']] as Array<[Mode, string]>).map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={mode === key} disabled={busy} onClick={() => { setMode(key); setPreview(null); setError(''); }}
              className={`rounded-md px-4 py-1.5 text-sm font-medium ${mode === key ? 'bg-white text-brand-600 shadow-theme-xs dark:bg-gray-800 dark:text-brand-400' : 'text-gray-600 hover:text-gray-900 dark:text-gray-400'}`}>{label}</button>
          ))}
        </div>}
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          {lengthMode && !quotation ? 'Sell aluminium profiles by length: pick the profile, enter the length and pieces, then calculate.'
            : !quotation && defaultsApplied ? <>Materials and profiles are filled in from <Link href="/admin/aluminium/quotation-settings" className="text-brand-500 hover:underline">Quotation Settings</Link>. Enter the customer and sizes, then calculate.</>
            : !quotation ? <>Tip: set your usual materials in <Link href="/admin/aluminium/quotation-settings" className="text-brand-500 hover:underline">Quotation Settings</Link> to skip choosing them every time.</>
            : 'Drafts do not reserve stock. Confirming creates the invoice and deducts stock.'}
        </p>
      </header>

      <div className="flex-1 overflow-y-auto">
        <fieldset disabled={busy} className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            <FormSection step={1} title="Customer" description="Search an existing customer, or type a new name and phone.">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div><Label htmlFor="quotation-customer">Customer</Label><Input id="quotation-customer" list={customerListId} autoComplete="off" value={customerQuery} disabled={customersLoading} onChange={(event) => selectOrTypeCustomer(event.target.value)} placeholder={customersLoading ? 'Loading customers...' : 'Search or type a new name'} /><datalist id={customerListId}>{customers.map((row) => <option key={row.id} value={customerLabel(row)} />)}</datalist>{form.customerId ? <p className="mt-1 text-xs text-success-600">Existing customer</p> : form.customerName.trim() ? <p className="mt-1 text-xs text-gray-500">New customer — enter a phone</p> : null}</div>
                <div><Label>Phone</Label><Input value={form.customerPhone} disabled={Boolean(form.customerId)} onChange={(event) => change({ customerPhone: event.target.value })} placeholder="03XX-XXXXXXX" /></div>
                <div><Label>Address</Label><Input value={form.customerAddress} disabled={Boolean(form.customerId)} onChange={(event) => change({ customerAddress: event.target.value })} placeholder="Customer address" /></div>
              </div>
            </FormSection>

            {lengthMode ? <LengthSaleFields value={lengthSale} onChange={(value) => { setLengthSale(value); setPreview(null); }} step={2} />
              : designMode ? <WindowDesignFields value={design} onChange={(value) => { setDesign(value); setPreview(null); }} windowType={windowType} windowTypeField={windowTypeField} materialsStep={3} />
              : <FormSection step={2} title="Window & Materials" description="This older quotation lists stock pieces directly.">
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                    <div className="md:col-span-1">{windowTypeField}</div>
                    <div><Label>Width</Label><Input type="number" min="0" value={form.width} onChange={(event) => change({ width: Number(event.target.value) })} /></div>
                    <div><Label>Height</Label><Input type="number" min="0" value={form.height} onChange={(event) => change({ height: Number(event.target.value) })} /></div>
                    <div><Label>Unit</Label><select className={selectClass} value={form.dimensionUnit} onChange={(event) => change({ dimensionUnit: event.target.value })}><option value="ft">Feet</option><option value="in">Inches</option><option value="mm">Millimetres</option></select></div>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800"><table className="w-full min-w-[760px] text-sm"><thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:bg-white/[0.03]"><tr><th className="p-3 text-left">Stock profile</th><th className="p-3">Available</th><th className="p-3">Pieces</th><th className="p-3" /></tr></thead>
                    <tbody>{lines.map((line, index) => { const entry = stockEntries.find((row) => String(row.id) === line.stockEntryId); return <tr key={index} className="border-t border-gray-100 dark:border-gray-800"><td className="p-3"><select className={selectClass} value={line.stockEntryId} onChange={(event) => { setLines((current) => current.map((row, i) => i === index ? { ...row, stockEntryId: event.target.value } : row)); setPreview(null); }}><option value="">Select stocked profile</option>{options.map((row) => <option key={row.id} value={row.id}>{row.companyProfileName || row.priceItem?.type} | {row.companyName || 'Stock'} | {row.companyThickness || '—'} | {row.companyFinish || '—'} | Length: {row.priceItem?.length} | Stock #{row.id}</option>)}</select></td><td className="p-3 text-center">{entry?.remainingQuantity ?? '—'}</td><td className="w-32 p-3"><Input type="number" min="1" value={line.quantity} onChange={(event) => { setLines((current) => current.map((row, i) => i === index ? { ...row, quantity: Number(event.target.value) } : row)); setPreview(null); }} /></td><td className="p-3 text-right"><button type="button" className="text-sm text-error-600 hover:text-error-700" onClick={() => { setLines((current) => current.filter((_, i) => i !== index)); setPreview(null); }}>Remove</button></td></tr>; })}</tbody>
                  </table></div>
                  <button type="button" className="text-sm font-medium text-brand-500 hover:text-brand-600" onClick={() => { setLines((current) => [...current, { stockEntryId: '', quantity: 1 }]); setPreview(null); }}>+ Add material</button>
                </div>
              </FormSection>}

            <FormSection step={designMode ? 4 : 3} title="Charges & Notes" description="Added on top of the aluminium. Leave at 0 if not charged.">
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div><Label>Hardware (Rs.)</Label><Input type="number" min="0" value={form.hardware} onChange={(event) => change({ hardware: Number(event.target.value) })} /><p className="mt-1 text-xs text-gray-500">Handles, locks, rollers</p></div>
                  <div><Label>Labour (Rs.)</Label><Input type="number" min="0" value={form.labour} onChange={(event) => change({ labour: Number(event.target.value) })} /><p className="mt-1 text-xs text-gray-500">Making and fitting</p></div>
                  {designMode && <div><Label>Glass Rate (Rs. / sq ft)</Label><Input type="number" min="0" value={form.glassRate} onChange={(event) => change({ glassRate: Number(event.target.value) })} />
                    <p className="mt-1 text-xs text-gray-500">{glassSqft > 0 ? <>{sqftText(glassSqft)} sq ft × Rs. {Number(form.glassRate || 0).toLocaleString()} = <span className="font-medium text-gray-700 dark:text-gray-300">{money(glassCharge)}</span></> : 'Enter window sizes first'}</p></div>}
                  <div><Label>Rent (Rs.)</Label><Input type="number" min="0" value={form.rent} onChange={(event) => change({ rent: Number(event.target.value) })} /><p className="mt-1 text-xs text-gray-500">Transport / kiraya</p></div>
                </div>
                <div className="grid grid-cols-1 gap-4 border-t border-gray-100 pt-4 dark:border-gray-800 md:grid-cols-3">
                  <div><Label>Carriage / Other Charges (Rs.)</Label><Input type="number" min="0" value={form.carriage} onChange={(event) => change({ carriage: Number(event.target.value) })} /></div>
                  <div><Label>Discount (%)</Label><Input type="number" min="0" max="100" step={0.5} value={form.discountPercent} onChange={(event) => changeDiscount(Number(event.target.value))} />
                    <p className={`mt-1 text-xs ${discountValid ? 'text-gray-500' : 'text-error-600'}`}>{!discountValid ? 'Enter 0 to 100' : preview && form.discountPercent > 0 ? <>{percentText(form.discountPercent)} of aluminium {money(preview.subtotal)} = <span className="font-medium text-gray-700 dark:text-gray-300">− {money(preview.discount)}</span></> : 'On the aluminium amount only'}</p></div>
                  <div><Label>Advance Paid (Rs.)</Label><Input type="number" min="0" value={form.paidAmount} onChange={(event) => change({ paidAmount: Number(event.target.value) })} /></div>
                </div>
                <div><Label>Remarks</Label><textarea rows={3} className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90" placeholder="Internal notes for this quotation (not printed for the customer)" value={form.remarks} onChange={(event) => change({ remarks: event.target.value })} /></div>
              </div>
            </FormSection>

            {preview && <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-brand-500">Material Estimate</h3>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${shortBars ? 'bg-error-50 text-error-600 dark:bg-error-500/15' : 'bg-success-50 text-success-600 dark:bg-success-500/15'}`}>{shortBars ? `${shortBars} ${byFeet ? 'bars' : 'lines'} to purchase` : 'All in stock'}</span>
              </div>
              <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
                <thead><tr className="border-b border-gray-200 text-left text-xs uppercase tracking-wide text-gray-500 dark:border-gray-800"><th className="py-2 pr-3 font-medium">Profile</th><th className="px-3 py-2 text-right font-medium">{byFeet ? 'Bars' : 'Pieces'}</th>{byFeet && <th className="px-3 py-2 text-right font-medium">Feet charged</th>}<th className="px-3 py-2 text-right font-medium">{byFeet ? 'Rate / ft' : 'Rate'}</th><th className="px-3 py-2 text-right font-medium">Amount</th><th className="py-2 pl-3 text-right font-medium">Stock</th></tr></thead>
                <tbody>{materialRows.map((row, index) => <tr key={index} className="border-b border-gray-100 last:border-0 dark:border-gray-800"><td className="py-3 pr-3 font-medium text-gray-800 dark:text-white/90">{row.name}</td><td className="px-3 py-3 text-right">{row.bars}</td>{byFeet && <td className="px-3 py-3 text-right">{row.feet.toFixed(2)}</td>}<td className="px-3 py-3 text-right">{money(row.rate)}</td><td className="px-3 py-3 text-right font-medium text-gray-800 dark:text-white/90">{money(row.value)}</td><td className={`py-3 pl-3 text-right text-xs font-medium ${row.short ? 'text-error-600' : 'text-success-600'}`}>{row.short ? `${row.short} short` : 'Available'}</td></tr>)}</tbody>
              </table></div>
              {preview.cuttingPlan && <details className="mt-5 rounded-xl border border-gray-200 dark:border-gray-800">
                <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-gray-700 dark:text-gray-300">Cutting list — every piece, bar and leftover</summary>
                <div className="border-t border-gray-200 p-4 dark:border-gray-800"><WindowCuttingResult plan={preview.cuttingPlan} /></div>
              </details>}
            </section>}
          </div>

          <aside className="lg:sticky lg:top-0 lg:self-start">
            <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Quotation Summary</h3>
              <dl className="mt-4 space-y-2 border-b border-gray-100 pb-4 text-sm dark:border-gray-800">
                <div className="flex justify-between gap-3"><dt className="text-gray-500">Customer</dt><dd className="truncate text-right font-medium text-gray-800 dark:text-white/90">{form.customerName.trim() || '—'}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-gray-500">Type</dt><dd className="truncate text-right font-medium text-gray-800 dark:text-white/90">{lengthMode ? 'Length sale' : windowType?.name || '—'}</dd></div>
                {lengthMode && <div className="flex justify-between gap-3"><dt className="text-gray-500">Pieces</dt><dd className="font-medium text-gray-800 dark:text-white/90">{lengthPieces}</dd></div>}
                {designMode && <div className="flex justify-between gap-3"><dt className="text-gray-500">Windows</dt><dd className="font-medium text-gray-800 dark:text-white/90">{windowCount}{design.withJali ? ' · with jali' : ''}</dd></div>}
                {preview?.cuttingPlan && <div className="flex justify-between gap-3"><dt className="text-gray-500">Aluminium charged</dt><dd className="font-medium text-gray-800 dark:text-white/90">{chargedFeet.toFixed(2)} ft</dd></div>}
              </dl>
              {preview ? <div className="space-y-2 pt-4">
                {summaryRow('Aluminium', money(preview.subtotal))}
                {(preview.hardware || 0) > 0 && summaryRow('Hardware', money(preview.hardware || 0))}
                {(preview.labour || 0) > 0 && summaryRow('Labour', money(preview.labour || 0))}
                {(preview.glassCharge || 0) > 0 && summaryRow(`Glass (${sqftText(preview.glassSqft || 0)} sq ft)`, money(preview.glassCharge || 0))}
                {(preview.rent || 0) > 0 && summaryRow('Rent', money(preview.rent || 0))}
                {preview.carriage > 0 && summaryRow('Carriage / other', money(preview.carriage))}
                {preview.discount > 0 && summaryRow(preview.discountPercent ? `Discount (${percentText(preview.discountPercent)} on aluminium)` : 'Discount', `− ${money(preview.discount)}`)}
                <div className="my-3 border-t border-gray-100 dark:border-gray-800" />
                {summaryRow('Total', money(preview.billValue), true)}
                {preview.paidAmount > 0 && summaryRow('Advance paid', money(preview.paidAmount))}
                {summaryRow('Balance', money(preview.balance))}
                <p className={`mt-3 rounded-lg px-3 py-2 text-xs font-medium ${shortBars ? 'bg-error-50 text-error-600 dark:bg-error-500/15' : 'bg-success-50 text-success-600 dark:bg-success-500/15'}`}>{shortBars ? `${shortBars} ${byFeet ? 'bars' : 'lines'} not in stock — will be marked for purchase` : 'All material is in stock'}</p>
              </div> : <p className="pt-4 text-sm text-gray-500">{lengthMode ? 'Enter the lengths' : 'Enter sizes'} and press Calculate to see the amount.</p>}
              <Button type="button" variant={preview ? 'outline' : 'primary'} className="mt-5 w-full" disabled={busy} onClick={() => void run('preview')}>{busy ? 'Calculating...' : preview ? 'Recalculate' : 'Calculate'}</Button>
            </div>
          </aside>
        </fieldset>
      </div>

      <footer className="flex flex-col gap-3 border-t border-gray-200 bg-white px-6 py-4 dark:border-gray-800 dark:bg-gray-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-h-5 text-sm">{error ? <p role="alert" className="text-error-600">{error}</p> : <span className="text-gray-500">{preview ? 'Estimate is up to date.' : 'Press Calculate to see the amount.'}</span>}</div>
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => void run('save')}>Save Draft</Button>
          <Button type="button" disabled={busy} onClick={() => void run('convert')}>{busy ? 'Processing...' : 'Confirm Quotation'}</Button>
        </div>
      </footer>
    </div>
  </Modal>;
}
