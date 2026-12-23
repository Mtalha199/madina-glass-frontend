"use client";
import React, { useEffect, useMemo, useState } from "react";
import { Modal } from "../ui/modal";
import Button from "../ui/button/Button";
import Input from "../form/input/InputField";
import Label from "../form/Label";
import Select from "../form/Select";
import { estimatesApi } from "@/lib/api/estimate";
import { customersApi } from "@/lib/api/customer";
import GlassItemsTable from "@/components/glass/GlassItemsTable";
import CustomerStatement from "@/components/glass/CustomerStatement";
import { TermsBox } from "@/components/glass/BillExtras";
import { useGlassCatalog } from "@/lib/glass/useGlassCatalog";
import { DEFAULT_TERMS, GlassLine, cleanNumber, firstLine, isFilled, lineFromSaved, linePayload, linesTotals, confirmMissingRates, stopEnterSubmit, toNumber } from "@/lib/glass/lines";

const emptyForm = () => ({
  customerType: "WALKIN",
  customerId: undefined as number | undefined,
  name: "",
  phone: "",
  address: "",
  driverName: "",
  cutterName: "",
  fitterName: "",
  carriage: "",
  discountPercent: "",
  remarks: DEFAULT_TERMS,
});

const moneyText = (value: number) => `Rs. ${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const text = (value: unknown) => (Number(value) ? String(value) : "");

/** New estimate, or (with `estimateId`) edit an open one. */
export default function EstimateFormModal({ isOpen, onClose, onSuccess, estimateId }: { isOpen: boolean; onClose: () => void; onSuccess?: () => void; estimateId?: number | null }) {
  const editing = Boolean(estimateId);
  const [saving, setSaving] = useState(false);
  const [loadingEstimate, setLoadingEstimate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerLookup, setCustomerLookup] = useState("");
  const { catalog, loaded: ratesLoaded } = useGlassCatalog(isOpen);
  const [items, setItems] = useState<GlassLine[]>(() => [firstLine(catalog)]);
  const [touched, setTouched] = useState(false);
  const [formData, setFormData] = useState<any>(emptyForm);

  // New estimate: the first line takes its rate from Glass Rates once loaded.
  useEffect(() => {
    if (!editing && ratesLoaded && !touched) setItems([firstLine(catalog)]);
  }, [editing, ratesLoaded, catalog, touched]);

  useEffect(() => {
    if (!isOpen || !editing || !ratesLoaded) return;
    setLoadingEstimate(true);
    setError(null);
    estimatesApi
      .getEstimateById(Number(estimateId))
      .then((res) => {
        const estimate = res?.data || res;
        setFormData({
          customerType: estimate?.customerType || "WALKIN",
          customerId: estimate?.customerId || undefined,
          name: estimate?.name || "",
          phone: estimate?.phone || "",
          address: estimate?.address || "",
          driverName: estimate?.driverName || "",
          cutterName: estimate?.cutterName || "",
          fitterName: estimate?.fitterName || "",
          carriage: text(estimate?.carriage),
          discountPercent: text(estimate?.discountPercent),
          remarks: estimate?.remarks ?? DEFAULT_TERMS,
        });
        const lines = (estimate?.items || []).map((item: any) => lineFromSaved(item, catalog));
        setItems(lines.length ? lines : [firstLine(catalog)]);
        setCustomerLookup(estimate?.customerId ? `${estimate.customerId} - ${estimate.name || ""} (${estimate.phone || ""})` : "");
      })
      .catch(() => setError("Could not load this estimate."))
      .finally(() => setLoadingEstimate(false));
  }, [isOpen, editing, estimateId, ratesLoaded, catalog]);

  useEffect(() => {
    if (!isOpen || formData.customerType !== "CUSTOMER") return;
    setCustomersLoading(true);
    customersApi
      .getCustomers()
      .then((res) => setCustomers(res?.data || res || []))
      .catch(() => setCustomers([]))
      .finally(() => setCustomersLoading(false));
  }, [isOpen, formData.customerType]);

  const applyCustomerSelection = (rawCustomerId: string | number) => {
    const customerId = Number(rawCustomerId || 0);
    if (!customerId) {
      setFormData((prev: any) => ({ ...prev, customerId: undefined }));
      return;
    }
    const selected = customers.find((c: any) => Number(c.id) === customerId);
    if (selected) setCustomerLookup(`${selected.id} - ${selected.name} (${selected.phone})`);
    setFormData((prev: any) => ({
      ...prev,
      customerId,
      name: selected?.name || prev.name,
      phone: selected?.phone || prev.phone,
      address: selected?.address || prev.address,
    }));
  };

  const handleCustomerLookupChange = (value: string) => {
    setCustomerLookup(value);
    const customerId = Number(value.trim().match(/^(\d+)/)?.[1] || 0);
    if (!customerId) {
      setFormData((prev: any) => ({ ...prev, customerId: undefined }));
      return;
    }
    applyCustomerSelection(customerId);
  };

  const totals = linesTotals(items);
  const summary = useMemo(() => {
    const subTotal = totals.subTotal;
    const discountPercent = Math.max(0, Math.min(100, toNumber(formData.discountPercent)));
    const discountAmount = Number(((subTotal * discountPercent) / 100).toFixed(2));
    const carriage = toNumber(formData.carriage);
    const grandTotal = Number((subTotal - discountAmount + carriage).toFixed(2));
    return { subTotal, discountPercent, discountAmount, carriage, grandTotal };
  }, [totals.subTotal, formData.discountPercent, formData.carriage]);

  const setLines = (lines: GlassLine[]) => {
    setTouched(true);
    setItems(lines);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      const payload = {
        customerType: formData.customerType,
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
        billValue: summary.grandTotal,
        items: filled.map(linePayload),
      } as any;
      if (editing) {
        await estimatesApi.updateEstimate(Number(estimateId), payload);
      } else {
        await estimatesApi.createEstimate(payload);
        setFormData(emptyForm());
        setCustomerLookup("");
        setTouched(false);
        setItems([firstLine(catalog)]);
      }
      onSuccess?.();
      onClose?.();
    } catch (err: any) {
      const message = err?.response?.data?.message;
      setError(Array.isArray(message) ? message.join(", ") : message || "Could not save the estimate. Please check the details.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-[1400px] m-4">
      <div className="bg-white dark:bg-gray-900 p-8 rounded-3xl overflow-y-auto max-h-[95vh]">
        <h4 className="text-2xl font-semibold mb-6">{editing ? "Edit Estimate" : "New Estimate"}</h4>

        {loadingEstimate ? (
          <div className="py-8 text-sm text-gray-500">Loading estimate...</div>
        ) : (
          <form onSubmit={handleSubmit} onKeyDown={stopEnterSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <Label>Customer Type</Label>
                <Select
                  options={[
                    { value: "CUSTOMER", label: "PERMANANT CUSTOMER" },
                    { value: "WALKIN", label: "WALK-IN CUSTOMER" },
                  ]}
                  value={formData.customerType}
                  onChange={(value) => {
                    if (value === "WALKIN") setCustomerLookup("");
                    setFormData({ ...formData, customerType: value, customerId: value === "CUSTOMER" ? formData.customerId : undefined });
                  }}
                  placeholder="Select customer type"
                />
              </div>

              {formData.customerType === "CUSTOMER" && (
                <div>
                  <Label>Customer (Existing / New)</Label>
                  <Input
                    placeholder={customersLoading ? "Loading customers..." : "Type ID or choose customer"}
                    value={customerLookup}
                    onChange={(e) => handleCustomerLookupChange(e.target.value)}
                    list={editing ? "edit-estimate-customer-options" : "estimate-customer-options"}
                  />
                  <datalist id={editing ? "edit-estimate-customer-options" : "estimate-customer-options"}>
                    {customers.map((c: any) => (
                      <option key={c.id} value={`${c.id} - ${c.name} (${c.phone})`} />
                    ))}
                  </datalist>
                </div>
              )}

              <div>
                <Label>Customer Name</Label>
                <Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
              </div>
              <div>
                <Label>Phone</Label>
                <Input value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} required />
              </div>
              <div>
                <Label>Address</Label>
                <Input value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} />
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

            {formData.customerType === "CUSTOMER" && <CustomerStatement customerId={formData.customerId} phone={formData.phone} />}

            <GlassItemsTable lines={items} onChange={setLines} catalog={catalog} title="Estimate items" />

            <TermsBox id={editing ? "edit-estimate-terms" : "estimate-terms"} value={formData.remarks} onChange={(remarks) => setFormData({ ...formData, remarks })} />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-6 border-t">
              <div className="hidden md:block" />
              <div className="bg-gray-50 dark:bg-white/5 p-6 rounded-2xl space-y-3">
                <div className="flex justify-between text-sm text-gray-600 dark:text-gray-300">
                  <span>Total pieces · sq ft:</span>
                  <span className="font-semibold text-gray-900 dark:text-white">{totals.pieces.toLocaleString()} · {totals.sqft.toLocaleString()} sq ft</span>
                </div>
                {totals.polishValue > 0 && (
                  <div className="flex justify-between text-sm text-gray-600 dark:text-gray-300">
                    <span>Polish (included):</span>
                    <span>{moneyText(totals.polishValue)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Sub-Total:</span>
                  <span className="font-bold">{moneyText(summary.subTotal)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Discount (%):</span>
                  <input inputMode="decimal" placeholder="0" className="w-24 border rounded p-1 text-right" value={formData.discountPercent} onChange={(e) => setFormData({ ...formData, discountPercent: cleanNumber(e.target.value) })} />
                </div>
                <div className="flex justify-between text-sm">
                  <span>Discount Amount:</span>
                  <span>- {moneyText(summary.discountAmount)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Carriage (+):</span>
                  <input inputMode="decimal" placeholder="0" className="w-24 border rounded p-1 text-right" value={formData.carriage} onChange={(e) => setFormData({ ...formData, carriage: cleanNumber(e.target.value) })} />
                </div>
                <div className="flex justify-between text-xl border-t pt-2 font-bold text-brand-500">
                  <span>Grand Total:</span>
                  <span>{moneyText(summary.grandTotal)}</span>
                </div>
              </div>
            </div>

            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

            <div className="flex justify-end gap-3 mt-4">
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving..." : editing ? "Update Estimate" : "Create Estimate"}</Button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
