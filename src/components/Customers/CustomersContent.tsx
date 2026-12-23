"use client";
import React, { useEffect, useMemo, useState } from "react";
import Skeleton from "../ui/skeleton/Skeleton";
import ResourceNotFound from "../common/ResourceNotFound";
import { customersApi } from "@/lib/api/customer";
import CustomerHistoryModal from "./CustomerHistoryModal";
import ConfirmModal from "../common/ConfirmModal";
import { downloadAllCustomers } from "./exportCustomers";
import CustomerBalanceModal from "./CustomerBalanceModal";
import { usePermissions } from "@/context/PermissionsContext";

/** Phone digits in one form: "+92 300-1234567" and "0300 1234567" both become "03001234567". */
function phoneDigits(value: string) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.startsWith("92") && digits.length === 12 ? `0${digits.slice(2)}` : digits;
}

/** True when the customer's name, phone or address matches what was typed. */
function matchesSearch(customer: any, query: string) {
  const text = query.trim().toLowerCase();
  if (!text) return true;
  const words = text.split(/\s+/);
  const haystack = `${customer.name || ""} ${customer.address || ""}`.toLowerCase();
  if (words.every((word) => haystack.includes(word))) return true;
  if (!/^[\d\s+()-]+$/.test(text)) return false;
  const digits = text.replace(/\D/g, "");
  if (digits.length < 3) return false;
  // "0300…", "300…", "92300…" and "+92 300…" all find 0300…
  const typed = [digits, digits.startsWith("92") ? digits.slice(2) : ""].map((d) => d.replace(/^0/, "")).filter((d) => d.length >= 3);
  const phone = phoneDigits(customer.phone);
  return typed.some((d) => phone.includes(d));
}

export default function CustomersContent({ filterType = "ALL" }: { filterType?: "ALL" | "PERMANENT" | "WALKIN" }) {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [customerToDelete, setCustomerToDelete] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const { hasPermission } = usePermissions();
  const canAdd = hasPermission("invoice.create");
  const canSetBalance = hasPermission("invoice.update");
  const [balanceModal, setBalanceModal] = useState<null | { kind: "create" } | { kind: "edit"; customer: any; opening: any }>(null);
  const [savedNote, setSavedNote] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState<{ text: string; failed?: boolean } | null>(null);

  const handleExport = async () => {
    setExporting(true);
    setExportNote(null);
    try {
      const done = await downloadAllCustomers();
      setExportNote({ text: `Downloaded ${done.customers} customers, ${done.invoices} invoices and ${done.payments} payments.` });
    } catch (err: any) {
      setExportNote({ text: err?.response?.data?.message || "Could not download the customers. Please try again.", failed: true });
    } finally {
      setExporting(false);
    }
  };
  
  const handleViewHistory = (id: number) => {
    setSelectedCustomerId(id);
    setIsHistoryOpen(true);
  };

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await customersApi.getCustomers();
      const data = (res.data || res).map((c: any) => ({
        ...c,
        totalInvoices: c._count.invoices,
        totalBalance:
          c.totalBalance !== undefined && c.totalBalance !== null
            ? Number(c.totalBalance)
            : c.invoices.reduce((acc: number, inv: any) => acc + Number(inv.balance || 0), 0),
        permanentInvoices: c.invoices.filter((inv: any) => inv.customerType === "CUSTOMER").length,
        walkinInvoices: c.invoices.filter((inv: any) => inv.customerType === "WALKIN").length,
      }));
      setCustomers(data);
    } catch {
      setError("Failed to load customers");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRequest = (customer: any) => {
    setCustomerToDelete(customer);
  };

  const handleDeleteConfirm = async () => {
    if (!customerToDelete || Number(customerToDelete.totalInvoices || 0) > 0) return;
    try {
      setIsDeleting(true);
      await customersApi.deleteCustomer(customerToDelete.id);
      await fetchCustomers();
      setCustomerToDelete(null);
    } catch (err: any) {
      setDeleteError(err?.response?.data?.message || "Failed to delete customer. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const typeCustomers = useMemo(() => {
    if (filterType === "PERMANENT") {
      return customers.filter((c: any) => Number(c.permanentInvoices || 0) > 0);
    }
    if (filterType === "WALKIN") {
      return customers.filter((c: any) => Number(c.permanentInvoices || 0) === 0);
    }
    return customers;
  }, [customers, filterType]);

  const filteredCustomers = useMemo(() => typeCustomers.filter((c: any) => matchesSearch(c, search)), [typeCustomers, search]);

  if (loading) return <Skeleton variant="rectangular" height={400} />;
  if (error) return <ResourceNotFound variant="error" title="Error" message={error} />;
  const emptyMessage =
    filterType === "PERMANENT"
      ? "No permanent customers found."
      : filterType === "WALKIN"
        ? "No walk-in customers found."
        : "No customers yet. Add a customer, or they are added when you make a bill.";

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
      <div className="flex flex-col gap-2 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800">
        <div className="relative w-full sm:max-w-md">
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 fill-none stroke-gray-400" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone or address"
            aria-label="Search customers"
            className="h-11 w-full rounded-lg border border-gray-300 bg-transparent pl-10 pr-3.5 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:focus:border-brand-800"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {search.trim() ? `${filteredCustomers.length} of ${typeCustomers.length} customers` : `${typeCustomers.length} customer${typeCustomers.length === 1 ? "" : "s"}`}
          </p>
          {canAdd && filterType !== "PERMANENT" && (
            <button
              type="button"
              onClick={() => { setSavedNote(""); setBalanceModal({ kind: "create" }); }}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              + Add customer
            </button>
          )}
          {filterType === "ALL" && (
            <button
              type="button"
              onClick={() => void handleExport()}
              disabled={exporting}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
              </svg>
              {exporting ? "Preparing…" : "Download all (Excel)"}
            </button>
          )}
        </div>
      </div>
      {savedNote && (
        <p role="status" className="border-b border-brand-100 bg-brand-50 px-4 py-2.5 text-sm text-brand-700 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-300">{savedNote}</p>
      )}
      {exportNote && (
        <p role="status" className={`border-b px-4 py-2.5 text-sm ${exportNote.failed ? "border-error-100 bg-error-50 text-error-700" : "border-brand-100 bg-brand-50 text-brand-700 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-300"}`}>
          {exportNote.text}
        </p>
      )}
      <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="bg-gray-50/50 dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800">
          <tr className="text-xs font-semibold uppercase text-gray-500">
            <th className="px-6 py-4">Customer Name</th>
            <th className="px-6 py-4">Phone</th>
            <th className="px-6 py-4">Type</th>
            <th className="px-6 py-4">Total Orders</th>
            <th className="px-6 py-4">Total Balance</th>
            <th className="px-6 py-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {filteredCustomers.map((customer: any) => (
            <tr key={customer.id} className="text-sm hover:bg-gray-50 dark:hover:bg-white/5 transition">
              <td className="px-6 py-4 font-medium">{customer.name}</td>
              <td className="px-6 py-4 text-gray-500">{customer.phone}</td>
              <td className="px-6 py-4">
                {customer.permanentInvoices > 0 ? (
                  <span className="text-xs font-semibold px-2 py-1 rounded bg-blue-100 text-blue-700">
                    Permanent
                  </span>
                ) : (
                  <span className="text-xs font-semibold px-2 py-1 rounded bg-gray-100 text-gray-700">
                    Walk-In
                  </span>
                )}
              </td>
              <td className="px-6 py-4">{customer.totalInvoices} Bills</td>
              <td className="px-6 py-4">
                <span className={customer.totalBalance > 0 ? "text-red-600 font-bold" : "text-green-600"}>
                  Rs. {Math.abs(customer.totalBalance).toLocaleString()}
                  {customer.totalBalance < 0 ? " advance" : ""}
                </span>
                {customer.openingBalance && (
                  <span className="block text-xs text-gray-500">
                    incl. previous {customer.openingBalance.amount < 0 ? "advance " : ""}Rs. {Math.abs(customer.openingBalance.amount).toLocaleString()}
                  </span>
                )}
              </td>
              <td className="px-6 py-4 text-right">
                <div className="flex items-center justify-end gap-3">
                  {canSetBalance && (
                    <button
                      className="text-gray-700 hover:underline font-medium dark:text-gray-300"
                      onClick={() => { setSavedNote(""); setBalanceModal({ kind: "edit", customer, opening: customer.openingBalance || null }); }}
                    >
                      Previous balance
                    </button>
                  )}
                  <button className="text-red-600 hover:underline font-medium" onClick={() => handleDeleteRequest(customer)}>
                    Delete
                  </button>
                  <button className="text-brand-500 hover:underline font-medium" onClick={() => handleViewHistory(customer.id)}>
                    View History
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {typeCustomers.length === 0 && (
            <tr>
              <td colSpan={6} className="px-6 py-10 text-center text-sm text-gray-500">{emptyMessage}</td>
            </tr>
          )}
          {typeCustomers.length > 0 && filteredCustomers.length === 0 && (
            <tr>
              <td colSpan={6} className="px-6 py-10 text-center text-sm text-gray-500">
                No customer matches &ldquo;{search.trim()}&rdquo;.{" "}
                <button type="button" className="font-medium text-brand-500 hover:underline" onClick={() => setSearch("")}>Clear search</button>
              </td>
            </tr>
          )}
        </tbody>
      </table>
      </div>
      <CustomerBalanceModal
        isOpen={!!balanceModal}
        mode={balanceModal || { kind: "create" }}
        canSetBalance={canSetBalance}
        onClose={() => setBalanceModal(null)}
        onSaved={(message) => { setSavedNote(message); void fetchCustomers(); }}
      />
      <CustomerHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        customerId={selectedCustomerId}
        onPaymentSaved={fetchCustomers}
      />
      <ConfirmModal
        isOpen={!!customerToDelete}
        onClose={() => {
          if (!isDeleting) setCustomerToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title={Number(customerToDelete?.totalInvoices || 0) > 0 ? "Cannot Delete Customer" : "Delete Customer"}
        message={`Are you sure you want to delete customer ${customerToDelete?.name || ""}?${customerToDelete?.openingBalance ? ` Their previous balance of Rs. ${Math.abs(Number(customerToDelete.openingBalance.amount)).toLocaleString()} will be removed too.` : ""} This action cannot be undone.`}
        blockedMessage={
          Number(customerToDelete?.totalInvoices || 0) > 0
            ? `This customer has ${customerToDelete?.totalInvoices} invoice(s). Remove related invoices first, then delete the customer.`
            : undefined
        }
        confirmLabel="Delete Customer"
        cancelLabel="Keep Customer"
        variant="danger"
        isLoading={isDeleting}
      />
      <ConfirmModal
        isOpen={!!deleteError}
        onClose={() => setDeleteError(null)}
        title="Delete Failed"
        message={deleteError || ""}
        blockedMessage={deleteError || ""}
      />
    </div>
  );
}
