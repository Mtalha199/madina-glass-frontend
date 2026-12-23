"use client";
import React, { useEffect, useMemo, useState } from "react";
import { Modal } from "../ui/modal";
import Button from "../ui/button/Button";
import Input from "../form/input/InputField";
import Label from "../form/Label";
import Select from "../form/Select";
import { invoicesApi } from "@/lib/api/invoice";
import { customersApi } from "@/lib/api/customer";
import GlassItemsTable from "@/components/glass/GlassItemsTable";
import CustomerStatement from "@/components/glass/CustomerStatement";
import { ReceivedInSelect, TermsBox, defaultReceivedIn, receivedInPayload, usePaymentAccounts } from "@/components/glass/BillExtras";
import { useGlassCatalog } from "@/lib/glass/useGlassCatalog";
import { DEFAULT_TERMS, GlassLine, cleanNumber, firstLine, isFilled, linePayload, linesTotals, confirmMissingRates, stopEnterSubmit, toNumber } from "@/lib/glass/lines";

const emptyForm = (customerType: string) => ({
  customerType,
  deliveryStatus: "NOT_DELIVERED",
  customerId: undefined as number | undefined,
  name: "",
  phone: "",
  address: "",
  driverName: "",
  cutterName: "",
  fitterName: "",
  carriage: "",
  discountPercent: "",
  paidAmount: "",
  remarks: DEFAULT_TERMS,
});

const moneyText = (value: number) => `Rs. ${Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function CreateInvoiceModal({ isOpen, onClose, onSuccess, presetCustomerType, lockCustomerType = false }: any) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerLookup, setCustomerLookup] = useState("");
  const { catalog, loaded: ratesLoaded } = useGlassCatalog(isOpen);
  const accounts = usePaymentAccounts(isOpen);
  const [receivedIn, setReceivedIn] = useState("");

  const [items, setItems] = useState<GlassLine[]>(() => [firstLine(catalog)]);
  const [touched, setTouched] = useState(false);
  const [formData, setFormData] = useState<any>(() => emptyForm(presetCustomerType || "WALKIN"));

  // The first line takes its rate from Glass Rates once the list has loaded.
  useEffect(() => {
    if (ratesLoaded && !touched) setItems([firstLine(catalog)]);
  }, [ratesLoaded, catalog, touched]);

  useEffect(() => {
    if (!receivedIn || (receivedIn.startsWith("acc:") && !accounts.some((a) => `acc:${a.id}` === receivedIn))) {
      setReceivedIn(defaultReceivedIn(accounts));
    }
  }, [accounts, receivedIn]);

  useEffect(() => {
    if (!isOpen || !presetCustomerType) return;
    setFormData((prev: any) => ({
      ...prev,
      customerType: presetCustomerType,
      customerId: presetCustomerType === "CUSTOMER" ? prev.customerId : undefined,
    }));
    if (presetCustomerType === "WALKIN") {
      setCustomerLookup("");
    }
  }, [isOpen, presetCustomerType]);

  const permanentCustomers = useMemo(() => {
    return customers.filter((customer: any) =>
      Array.isArray(customer?.invoices) &&
      customer.invoices.some((inv: any) => String(inv?.customerType || "").toUpperCase() === "CUSTOMER")
    );
  }, [customers]);

  const applyCustomerSelection = (rawCustomerId: string | number) => {
    const customerId = Number(rawCustomerId || 0);
    if (!customerId) {
      setFormData((prev: any) => ({ ...prev, customerId: undefined }));
      return;
    }

    const selected = permanentCustomers.find((c: any) => Number(c.id) === customerId);
    if (selected) {
      setCustomerLookup(`${selected.id} - ${selected.name} (${selected.phone})`);
    }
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
    const idMatch = value.trim().match(/^(\d+)/);
    const customerId = Number(idMatch?.[1] || 0);
    if (!customerId) {
      setFormData((prev: any) => ({ ...prev, customerId: undefined }));
      return;
    }
    applyCustomerSelection(customerId);
  };

  useEffect(() => {
    if (!isOpen || formData.customerType !== "CUSTOMER") return;
    setCustomersLoading(true);
    customersApi
      .getCustomers()
      .then((res) => {
        setCustomers(res?.data || res || []);
      })
      .catch(() => setCustomers([]))
      .finally(() => setCustomersLoading(false));
  }, [isOpen, formData.customerType]);

  const totals = linesTotals(items);
  const summary = useMemo(() => {
    const subTotal = totals.subTotal;
    const discountPercent = Math.max(0, Math.min(100, toNumber(formData.discountPercent)));
    const discountAmount = Number(((subTotal * discountPercent) / 100).toFixed(2));
    const carriage = toNumber(formData.carriage);
    const grandTotal = Number((subTotal - discountAmount + carriage).toFixed(2));
    const paidAmount = toNumber(formData.paidAmount);
    const balance = Number((grandTotal - paidAmount).toFixed(2));
    return { subTotal, discountPercent, discountAmount, carriage, grandTotal, paidAmount, balance };
  }, [totals.subTotal, formData.discountPercent, formData.paidAmount, formData.carriage]);

  const setLines = (lines: GlassLine[]) => {
    setTouched(true);
    setItems(lines);
  };

  const reset = () => {
    setFormData(emptyForm(presetCustomerType || "WALKIN"));
    setCustomerLookup("");
    setTouched(false);
    setItems([firstLine(catalog)]);
    setError(null);
  };

  const handleSubmit = async (e: any) => {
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
    setLoading(true);
    setError(null);

    try {
      const payload = {
        customerType: formData.customerType,
        deliveryStatus: formData.deliveryStatus,
        customerId: formData.customerId ? Number(formData.customerId) : undefined,
        name: String(formData.name).trim(),
        phone: String(formData.phone).trim(),
        address: formData.address || undefined,
        driverName: formData.driverName || undefined,
        cutterName: formData.cutterName || undefined,
        fitterName: formData.fitterName || undefined,
        remarks: formData.remarks || undefined,
        discountPercent: summary.discountPercent,
        discount: summary.discountAmount,
        carriage: summary.carriage,
        paidAmount: summary.paidAmount,
        ...(summary.paidAmount > 0 ? receivedInPayload(receivedIn) : {}),
        items: filled.map(linePayload),
      } as any;

      await invoicesApi.createInvoice(payload);
      reset();
      onSuccess();
      onClose();
    } catch (err: any) {
      const message = err?.response?.data?.message;
      setError(Array.isArray(message) ? message.join(", ") : message || "Could not save the bill. Please check the details and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-[1400px] m-4">
      <div className="bg-white dark:bg-gray-900 p-8 rounded-3xl overflow-y-auto max-h-[95vh]">
        <h4 className="text-2xl font-semibold mb-6">New Sales Bill</h4>

        <form onSubmit={handleSubmit} onKeyDown={stopEnterSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {!lockCustomerType ? (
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
                    setFormData({
                      ...formData,
                      customerType: value,
                      customerId: value === "CUSTOMER" ? formData.customerId : undefined,
                    });
                  }}
                  placeholder="Select customer type"
                />
              </div>
            ) : (
              <div>
                <Label>Customer Type</Label>
                <Input value={formData.customerType} disabled />
              </div>
            )}

            {formData.customerType === "CUSTOMER" && (
              <div>
                <Label>Customer (Existing / New)</Label>
                <Input
                  placeholder={customersLoading ? "Loading customers..." : "Type ID or choose customer"}
                  value={customerLookup}
                  onChange={(e) => handleCustomerLookupChange(e.target.value)}
                  list="customer-existing-options"
                />
                <datalist id="customer-existing-options">
                  {permanentCustomers.map((c: any) => (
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

          {formData.customerType === "CUSTOMER" && <CustomerStatement customerId={formData.customerId} phone={formData.phone} />}

          <GlassItemsTable lines={items} onChange={setLines} catalog={catalog} />

          <TermsBox id="invoice-terms" value={formData.remarks} onChange={(remarks) => setFormData({ ...formData, remarks })} />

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
                <input
                  inputMode="decimal"
                  placeholder="0"
                  className="w-24 border rounded p-1 text-right"
                  value={formData.discountPercent}
                  onChange={(e) => setFormData({ ...formData, discountPercent: cleanNumber(e.target.value) })}
                />
              </div>
              <div className="flex justify-between text-sm">
                <span>Discount Amount:</span>
                <span>- {moneyText(summary.discountAmount)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span>Carriage (+):</span>
                <input
                  inputMode="decimal"
                  placeholder="0"
                  className="w-24 border rounded p-1 text-right"
                  value={formData.carriage}
                  onChange={(e) => setFormData({ ...formData, carriage: cleanNumber(e.target.value) })}
                />
              </div>
              <div className="flex justify-between text-xl border-t pt-2 font-bold text-brand-500">
                <span>Grand Total:</span>
                <span>{moneyText(summary.grandTotal)}</span>
              </div>
              <div className="flex flex-wrap justify-between items-center gap-2 pt-2">
                <span>Amount Paid:</span>
                <div className="flex items-center gap-2">
                  <input
                    inputMode="decimal"
                    placeholder="0"
                    aria-label="Amount paid"
                    className="w-32 border-2 border-brand-300 rounded p-1 text-right font-bold"
                    value={formData.paidAmount}
                    onChange={(e) => setFormData({ ...formData, paidAmount: cleanNumber(e.target.value) })}
                  />
                  <ReceivedInSelect id="invoice-received-in" accounts={accounts} value={receivedIn} onChange={setReceivedIn} />
                </div>
              </div>
              {summary.paidAmount > 0 && (
                <p className="text-xs text-gray-500 dark:text-gray-400">Saved as a receipt in this branch&apos;s Roznamcha and in the customer ledger.</p>
              )}
              <div className="flex justify-between text-brand-500 font-medium">
                <span>{summary.balance < 0 ? "Customer in plus:" : "Balance Due:"}</span>
                <span>{moneyText(Math.abs(summary.balance))}</span>
              </div>
            </div>
          </div>

          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Saving..." : "Create & Print"}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
