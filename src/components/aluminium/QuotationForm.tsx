"use client";

import { useEffect, useId, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import Button from '@/components/ui/button/Button';
import Input from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import { aluminiumApi, AluminiumStockEntry, AluminiumWindowType } from '@/lib/api/aluminium';
import { customersApi } from '@/lib/api/customer';
import WindowDesignFields, { emptyDesign, WindowDesign } from './WindowDesignFields';
import WindowCuttingResult from './WindowCuttingResult';
import { getOuterAdjustment } from '@/lib/aluminium-cutting-rules';

type MaterialLine = { stockEntryId: string; quantity: number };
type QuotePayload = {
  fulfillment?: { confirmedWithShortage: boolean; pendingStock: Array<{ profileName: string; missing: number }> };
  design?: WindowDesign;
  cuttingPlan?: Array<{ profileName: string; stockEntryId: number | null; lengthInches: number; remainingInches: number; shortageReason?: string; minimumPurchaseLengthInches?: number; cuts: Array<{ role: string; lengthInches: number; actualLengthInches?: number; billingLengthInches?: number }> }>;
  customerId: number; customerName: string; customerPhone: string; customerAddress: string;
  windowTypeId: number; width: number; height: number; dimensionUnit: string;
  discount: number; carriage: number; paidAmount: number; remarks: string;
  billValue: number; subtotal: number; balance: number;
  items: Array<{ stockEntryId: number; quantity: number; rate: number; value: number; type: string; length: string; thickness?: string; finish?: string; available: number; shortage: number }>;
};
export type AluminiumQuotation = { id: number; quotationNumber: string; convertedInvoiceId: number | null; payload: QuotePayload };
const money = (value: number) => `Rs. ${Number(value || 0).toLocaleString()}`;
const defaults = () => ({ customerId: '', customerName: '', customerPhone: '', customerAddress: '', windowTypeId: '', width: 0, height: 0, dimensionUnit: 'in', discount: 0, carriage: 0, paidAmount: 0, remarks: '' });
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
  const designMode = !quotation || Boolean(quotation.payload.design);
  const [lines, setLines] = useState<MaterialLine[]>([{ stockEntryId: '', quantity: 1 }]);
  const [preview, setPreview] = useState<QuotePayload | null>(null);
  const [savedId, setSavedId] = useState<number | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const customerListId = useId();
  const [customerQuery, setCustomerQuery] = useState('');
  const [customersLoading, setCustomersLoading] = useState(false);
  const customerLabel = (row: { id: number; name: string; phone: string }) => `${row.name} — ${row.phone} (#${row.id})`;

  useEffect(() => {
    if (!isOpen) return;
    setError(''); setPreview(null); setSavedId(quotation?.id);
    const data = quotation?.payload;
    setDesign(data?.design || emptyDesign());
    setCustomerQuery(data ? customerLabel({ id: data.customerId, name: data.customerName, phone: data.customerPhone }) : '');
    setForm(data ? { customerId: String(data.customerId), customerName: data.customerName, customerPhone: data.customerPhone, customerAddress: data.customerAddress, windowTypeId: String(data.windowTypeId), width: data.width, height: data.height, dimensionUnit: data.dimensionUnit,
      discount: data.discount, carriage: data.carriage, paidAmount: data.paidAmount, remarks: data.remarks } : defaults());
    setLines(data ? data.items.map((item) => ({ stockEntryId: String(item.stockEntryId), quantity: item.quantity })) : [{ stockEntryId: '', quantity: 1 }]);
    let cancelled = false;
    setCustomersLoading(true);
    customersApi.getCustomers().then((res) => { if (!cancelled) setCustomers(res?.data || res || []); })
      .catch((error) => { if (!cancelled) setError(message(error)); })
      .finally(() => { if (!cancelled) setCustomersLoading(false); });
    return () => { cancelled = true; };
  }, [isOpen, quotation]);

  const payload = () => {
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
    if (next.windowTypeId !== undefined && next.windowTypeId !== form.windowTypeId) setDesign((current) => ({ ...current, outerAdjustmentInches: undefined, palaHeightAdjustmentInches: undefined, palaWidthAdjustmentInches: undefined }));
    setForm((current) => ({ ...current, ...next })); setPreview(null);
  };
  const selectOrTypeCustomer = (value: string) => {
    setCustomerQuery(value);
    const selected = customers.find((row) => customerLabel(row) === value);
    change(selected ? { customerId: String(selected.id), customerName: selected.name, customerPhone: selected.phone, customerAddress: selected.address || '' }
      : { customerId: '', customerName: value, ...(form.customerId ? { customerPhone: '', customerAddress: '' } : {}) });
  };
  const options = stockEntries.filter((entry) => Number(entry.remainingQuantity) > 0 || lines.some((line) => line.stockEntryId === String(entry.id)));

  return <Modal isOpen={isOpen} onClose={() => { if (!busy) onClose(); }} className="max-w-[1280px] m-4">
    <div className="max-h-[95vh] overflow-y-auto rounded-3xl bg-white p-6 dark:bg-gray-900">
      <h2 className="text-2xl font-semibold dark:text-white">{quotation ? quotation.quotationNumber : 'New Aluminium Quotation'}</h2>
      <p className="mt-2 text-sm text-gray-500">Calculate materials and save a draft or confirm the quotation. Drafts do not reserve stock; confirming deducts the selected pieces.</p>
      <fieldset disabled={busy} className="mt-5 space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div><Label htmlFor="quotation-customer">Customer — Select or Add New</Label><Input id="quotation-customer" list={customerListId} autoComplete="off" value={customerQuery} disabled={customersLoading} onChange={(event) => selectOrTypeCustomer(event.target.value)} placeholder={customersLoading ? 'Loading customers...' : 'Search existing customer or type a new name'} /><datalist id={customerListId}>{customers.map((row) => <option key={row.id} value={customerLabel(row)} />)}</datalist><p className="mt-1 text-xs text-gray-500">{form.customerId ? 'Existing customer selected.' : 'Enter a new name and phone, or choose an existing customer from the suggestions.'}</p></div>
          <div><Label>Phone</Label><Input value={form.customerPhone} disabled={Boolean(form.customerId)} onChange={(event) => change({ customerPhone: event.target.value })} placeholder="Phone required for a new customer" /></div>
          <div><Label>Address</Label><Input value={form.customerAddress} disabled={Boolean(form.customerId)} onChange={(event) => change({ customerAddress: event.target.value })} placeholder="Customer address" /></div>
          <div><Label>Window / Door Type</Label><select className="w-full rounded-xl border bg-transparent p-3" value={form.windowTypeId} onChange={(event) => change({ windowTypeId: event.target.value })}><option value="">Select type</option>{windowTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select></div>
          {!designMode && <><div><Label>Width</Label><Input type="number" min="0" value={form.width} onChange={(event) => change({ width: Number(event.target.value) })} /></div>
          <div><Label>Height</Label><Input type="number" min="0" value={form.height} onChange={(event) => change({ height: Number(event.target.value) })} /></div>
          <div><Label>Dimension Unit</Label><select className="w-full rounded-xl border bg-transparent p-3" value={form.dimensionUnit} onChange={(event) => change({ dimensionUnit: event.target.value })}><option value="ft">Feet</option><option value="in">Inches</option><option value="mm">Millimetres</option></select></div></>}
        </div>
        {designMode ? <WindowDesignFields value={design} onChange={(value) => { setDesign(value); setPreview(null); }} windowType={windowTypes.find((type) => type.id === Number(form.windowTypeId))} /> : <>
        <p className="text-sm text-gray-500">Enter the full stock pieces required for each profile.</p>
        <div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[850px] text-sm"><thead className="bg-gray-50 dark:bg-gray-800"><tr><th className="p-3 text-left">Stock Profile / Company / Thickness / Finish / Piece Length</th><th className="p-3">Available</th><th className="p-3">Required Pieces</th><th className="p-3"></th></tr></thead>
          <tbody>{lines.map((line, index) => { const entry = stockEntries.find((row) => String(row.id) === line.stockEntryId); return <tr key={index} className="border-t"><td className="p-3"><select className="w-full rounded-xl border bg-transparent p-2" value={line.stockEntryId} onChange={(event) => { setLines((current) => current.map((row, i) => i === index ? { ...row, stockEntryId: event.target.value } : row)); setPreview(null); }}><option value="">Select stocked profile</option>{options.map((row) => <option key={row.id} value={row.id}>{row.companyProfileName || row.priceItem?.type} | {row.companyName || 'Stock'} | {row.companyThickness || '—'} | {row.companyFinish || '—'} | Length: {row.priceItem?.length} | Stock #{row.id}</option>)}</select></td><td className="p-3 text-center">{entry?.remainingQuantity ?? '—'}</td><td className="p-3"><Input type="number" min="1" value={line.quantity} onChange={(event) => { setLines((current) => current.map((row, i) => i === index ? { ...row, quantity: Number(event.target.value) } : row)); setPreview(null); }} /></td><td className="p-3"><button type="button" className="text-red-600" onClick={() => { setLines((current) => current.filter((_, i) => i !== index)); setPreview(null); }}>Remove</button></td></tr>; })}</tbody>
        </table></div>
        <Button type="button" variant="outline" onClick={() => { setLines((current) => [...current, { stockEntryId: '', quantity: 1 }]); setPreview(null); }}>+ Add Material</Button></>}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div><Label>Discount</Label><Input type="number" min="0" value={form.discount} onChange={(event) => change({ discount: Number(event.target.value) })} /></div>
          <div><Label>Carriage / Additional Charges</Label><Input type="number" min="0" value={form.carriage} onChange={(event) => change({ carriage: Number(event.target.value) })} /></div>
          <div><Label>Paid Amount</Label><Input type="number" min="0" value={form.paidAmount} onChange={(event) => change({ paidAmount: Number(event.target.value) })} /></div>
        </div>
        <div><Label>Remarks / Labour / Glass Details</Label><textarea className="w-full rounded-xl border bg-transparent p-3" value={form.remarks} onChange={(event) => change({ remarks: event.target.value })} /></div>
        {preview?.cuttingPlan && <WindowCuttingResult plan={preview.cuttingPlan} />}
        {preview && <div className="rounded-xl border p-4"><h3 className="font-semibold">Material Estimate & Stock Usage</h3><div className="overflow-x-auto"><table className="mt-3 w-full text-sm"><thead><tr><th className="p-2 text-left">Profile</th><th>Piece Length</th><th>{preview.design ? 'Billed Feet' : 'Pieces'}</th><th>{preview.design ? 'Rate / Foot' : 'Rate / Piece'}</th><th>Amount</th><th>Shortage</th></tr></thead><tbody>{preview.items.map((item, index) => <tr key={index}><td className="p-2">{item.type} {item.thickness} {item.finish}</td><td className="text-center">{item.length}</td><td className="text-center">{item.quantity}</td><td className="text-center">{money(item.rate)}</td><td className="text-center">{money(item.value)}</td><td className={`text-center ${item.shortage ? 'text-red-600' : 'text-green-600'}`}>{item.shortage ? `${item.shortage} pieces` : 'Available'}</td></tr>)}</tbody></table></div><p className="mt-4">Materials: {money(preview.subtotal)} · Total: <strong>{money(preview.billValue)}</strong> · Balance: {money(preview.balance)}</p></div>}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="button" variant="outline" onClick={() => void run('preview')}>Calculate Estimate</Button><Button type="button" variant="outline" onClick={() => void run('save')}>Save Draft</Button><Button type="button" onClick={() => void run('convert')}>{busy ? 'Processing...' : 'Confirm Quotation'}</Button></div>
      </fieldset>
    </div>
  </Modal>;
}
