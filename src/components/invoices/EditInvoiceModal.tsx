"use client";
import React, { useEffect, useMemo, useState } from "react";
import { Modal } from "../ui/modal";
import Button from "../ui/button/Button";
import Input from "../form/input/InputField";
import Label from "../form/Label";
import Select from "../form/Select";
import { invoicesApi } from "@/lib/api/invoice";
import GlassItemsTable from "@/components/glass/GlassItemsTable";
import { ReceivedInSelect, TermsBox, defaultReceivedIn, receivedInPayload, usePaymentAccounts } from "@/components/glass/BillExtras";
import { useGlassCatalog } from "@/lib/glass/useGlassCatalog";
import { GlassLine, cleanNumber, isFilled, lineFromSaved, linePayload, linesTotals, confirmMissingRates, stopEnterSubmit, toNumber } from "@/lib/glass/lines";

const moneyText = (value: number) => `Rs. ${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const text = (value: unknown) => (Number(value) ? String(value) : "");

export default function EditInvoiceModal({ isOpen, onClose, invoiceId, onSuccess }: any) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState<any>(null);
  const [saved, setSaved] = useState<any>(null);
  const [items, setItems] = useState<GlassLine[]>([]);
  const { catalog, loaded: ratesLoaded } = useGlassCatalog(isOpen);
  const accounts = usePaymentAccounts(isOpen);
  const [receivedIn, setReceivedIn] = useState("");

  useEffect(() => {
    if (!receivedIn || (receivedIn.startsWith("acc:") && !accounts.some((a) => `acc:${a.id}` === receivedIn))) {
      setReceivedIn(defaultReceivedIn(accounts));
    }
  }, [accounts, receivedIn]);

  useEffect(() => {
    if (!isOpen || !invoiceId || !ratesLoaded) return;
    setLoading(true);
    setError(null);
    invoicesApi
      .getInvoiceById(invoiceId)
      .then((res) => {
        const inv = res?.data || res;
        const paid = Number(inv.paidAmount || 0);
        const receipts = Number(inv.receiptsPaid || 0);
        setSaved({ paid, receipts, oldBillingPaid: Math.max(0, Number((paid - receipts).toFixed(2))), invoiceNumber: inv.invoiceNumber });
        setFormData({
          customerType: inv.customerType || "WALKIN",
          deliveryStatus: inv.deliveryStatus || "NOT_DELIVERED",
          customerId: inv.customerId,
          name: inv.customer?.name || "",
          phone: inv.customer?.phone || "",
          address: inv.address || inv.customer?.address || "",
          driverName: inv.driverName || "",
          cutterName: inv.cutterName || "",
          fitterName: inv.fitterName || "",
          carriage: text(inv.carriage),
          discountPercent: text(inv.discountPercent),
          billingPaid: text(Math.max(0, Number((paid - receipts).toFixed(2)))),
          newPayment: "",
          remarks: inv.remarks || "",
        });
        setItems((inv.items || []).map((item: any) => lineFromSaved(item, catalog)));
      })
      .catch(() => setError("Could not load this invoice."))
      .finally(() => setLoading(false));
  }, [isOpen, invoiceId, ratesLoaded, catalog]);

  const totals = linesTotals(items);
  const summary = useMemo(() => {
    const subTotal = totals.subTotal;
    const discountPercent = Math.max(0, Math.min(100, toNumber(formData?.discountPercent)));
    const discountAmount = Number(((subTotal * discountPercent) / 100).toFixed(2));
    const carriage = toNumber(formData?.carriage);
    const grandTotal = Number((subTotal - discountAmount + carriage).toFixed(2));
    const receipts = Number(saved?.receipts || 0);
    const billingPaid = saved?.oldBillingPaid > 0 ? toNumber(formData?.billingPaid) : 0;
    const newPayment = toNumber(formData?.newPayment);
    const paidAmount = Number((receipts + billingPaid + newPayment).toFixed(2));
    const balance = Number((grandTotal - paidAmount).toFixed(2));
    return { subTotal, discountPercent, discountAmount, carriage, grandTotal, receipts, billingPaid, newPayment, paidAmount, balance };
  }, [totals.subTotal, formData, saved]);

  const handleSave = async (e: any) => {
    e.preventDefault();
    if (!formData) return;
    if (!String(formData.name || "").trim() || !String(formData.phone || "").trim()) {
      setError("Customer name and phone number are required.");
      return;
    }
    const filled = items.filter(isFilled);
    if (!filled.length) {
      setError("Enter the width and height of at least one glass.");
      return;
    }
    if (!confirmMissingRates(filled)) return;

    setSaving(true);
    setError(null);
    try {
      const payload: any = {
        customerType: formData.customerType,
        deliveryStatus: formData.deliveryStatus,
        customerId: formData.customerId ? Number(formData.customerId) : undefined,
        name: String(formData.name).trim(),
        phone: String(formData.phone).trim(),
        address: formData.address || undefined,
        driverName: formData.driverName || undefined,
        cutterName: formData.cutterName || undefined,
        fitterName: formData.fitterName || undefined,
        remarks: formData.remarks,
        discountPercent: summary.discountPercent,
        discount: summary.discountAmount,
        carriage: summary.carriage,
        billingPaidAmount: summary.billingPaid,
        ...(summary.newPayment > 0 ? { newPaymentAmount: summary.newPayment, ...receivedInPayload(receivedIn) } : {}),
        items: filled.map(linePayload),
      };

      await invoicesApi.updateInvoice(invoiceId, payload);
      onSuccess?.();
      onClose();
    } catch (err: any) {
      const message = err?.response?.data?.message;
      setError(Array.isArray(message) ? message.join(", ") : message || "Could not save the changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-[1400px] m-4">
      <div className="bg-white dark:bg-gray-900 p-8 rounded-3xl overflow-y-auto max-h-[95vh]">
        <h4 className="text-2xl font-semibold mb-6">Edit Sales Bill{saved?.invoiceNumber ? ` · ${saved.invoiceNumber}` : ""}</h4>

        {loading || !formData ? (
          <div className="py-8 text-sm text-gray-500">{error || "Loading invoice..."}</div>
        ) : (
          <form onSubmit={handleSave} onKeyDown={stopEnterSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <Label>Customer Type</Label>
                <Select
                  options={[
                    { value: "CUSTOMER", label: "PERMANANT CUSTOMER" },
                    { value: "WALKIN", label: "WALK-IN CUSTOMER" },
                  ]}
                  value={formData.customerType}
                  onChange={(value) => setFormData({ ...formData, customerType: value })}
                />
              </div>
              <div>
                <Label>Customer ID</Label>
                <Input
                  type="number"
                  value={formData.customerId ?? ""}
                  onChange={(e) => setFormData({ ...formData, customerId: e.target.value })}
                />
              </div>
              <div>
                <Label>Customer Name</Label>
                <Input required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
              </div>
              <div>
                <Label>Phone</Label>
                <Input required value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
              </div>
              <div>
                <Label>Address</Label>
                <Input value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} />
              </div>
              <div>
                <Label>Delivery</Label>
                <Select
                  options={[
                    { value: "NOT_DELIVERED", label: "Not Delivered" },
                    { value: "DELIVERED", label: "Delivered" },
                  ]}
                  value={formData.deliveryStatus}
                  onChange={(value) => setFormData({ ...formData, deliveryStatus: value })}
                />
              </div>
              <div>
                <Label>Driver</Label>
                <Input value={formData.driverName} onChange={(e) => setFormData({ ...formData, driverName: e.target.value })} />
              </div>
              <div>
                <Label>Cutter</Label>
                <Input value={formData.cutterName} onChange={(e) => setFormData({ ...formData, cutterName: e.target.value })} />
              </div>
              <div>
                <Label>Fitter</Label>
                <Input value={formData.fitterName} onChange={(e) => setFormData({ ...formData, fitterName: e.target.value })} />
              </div>
            </div>

            <GlassItemsTable lines={items} onChange={setItems} catalog={catalog} />

            <TermsBox id="edit-invoice-terms" value={formData.remarks} onChange={(remarks) => setFormData({ ...formData, remarks })} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t">
              <div />
              <div className="bg-gray-50 dark:bg-white/5 p-6 rounded-2xl space-y-3">
                <div className="flex justify-between text-sm text-gray-600 dark:text-gray-300"><span>Total pieces · sq ft:</span><span className="font-semibold text-gray-900 dark:text-white">{totals.pieces.toLocaleString()} · {totals.sqft.toLocaleString()} sq ft</span></div>
                {totals.polishValue > 0 && <div className="flex justify-between text-sm text-gray-600 dark:text-gray-300"><span>Polish (included):</span><span>{moneyText(totals.polishValue)}</span></div>}
                <div className="flex justify-between"><span>Sub-Total:</span><span className="font-bold">{moneyText(summary.subTotal)}</span></div>
                <div className="flex justify-between items-center"><span>Discount (%):</span><input inputMode="decimal" placeholder="0" className="w-24 border rounded p-1 text-right" value={formData.discountPercent} onChange={(e) => setFormData({ ...formData, discountPercent: cleanNumber(e.target.value) })} /></div>
                <div className="flex justify-between text-sm"><span>Discount Amount:</span><span>- {moneyText(summary.discountAmount)}</span></div>
                <div className="flex justify-between items-center"><span>Carriage:</span><input inputMode="decimal" placeholder="0" className="w-24 border rounded p-1 text-right" value={formData.carriage} onChange={(e) => setFormData({ ...formData, carriage: cleanNumber(e.target.value) })} /></div>
                <div className="flex justify-between text-xl border-t pt-2 font-bold text-brand-500"><span>Grand Total:</span><span>{moneyText(summary.grandTotal)}</span></div>
                <div className="flex justify-between"><span>Received (Roznamcha receipts):</span><span className="font-semibold">{moneyText(summary.receipts)}</span></div>
                {saved?.oldBillingPaid > 0 && (
                  <div className="flex justify-between items-center">
                    <span>Paid at billing (old bill):</span>
                    <input inputMode="decimal" placeholder="0" aria-label="Paid at billing" className="w-32 border rounded p-1 text-right" value={formData.billingPaid} onChange={(e) => setFormData({ ...formData, billingPaid: cleanNumber(e.target.value) })} />
                  </div>
                )}
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <span>Receive payment now:</span>
                  <div className="flex items-center gap-2">
                    <input inputMode="decimal" placeholder="0" aria-label="Receive payment now" className="w-32 border-2 border-brand-300 rounded p-1 text-right font-bold" value={formData.newPayment} onChange={(e) => setFormData({ ...formData, newPayment: cleanNumber(e.target.value) })} />
                    <ReceivedInSelect id="edit-invoice-received-in" accounts={accounts} value={receivedIn} onChange={setReceivedIn} />
                  </div>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">To change or cancel a payment already received, open it in the Roznamcha or the customer ledger.</p>
                <div className="flex justify-between font-medium text-brand-500"><span>{summary.balance < 0 ? "Customer in plus:" : "Balance Due:"}</span><span>{moneyText(Math.abs(summary.balance))}</span></div>
              </div>
            </div>

            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

            <div className="flex justify-end gap-3 mt-4">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Changes"}</Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
