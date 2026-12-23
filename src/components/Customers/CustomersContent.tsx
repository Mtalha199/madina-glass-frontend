"use client";
import React, { useEffect, useMemo, useState } from "react";
import Skeleton from "../ui/skeleton/Skeleton";
import ResourceNotFound from "../common/ResourceNotFound";
import { customersApi } from "@/lib/api/customer";
import CustomerHistoryModal from "./CustomerHistoryModal";
import ConfirmModal from "../common/ConfirmModal";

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
  if (typeCustomers.length === 0) {
    const message =
      filterType === "PERMANENT"
        ? "No permanent customers found."
        : filterType === "WALKIN"
          ? "No walk-in customers found."
          : "No customers found.";
    return <ResourceNotFound variant="empty" title="No Customers" message={message} />;
  }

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
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {search.trim() ? `${filteredCustomers.length} of ${typeCustomers.length} customers` : `${typeCustomers.length} customers`}
        </p>
      </div>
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
                  Rs. {customer.totalBalance.toLocaleString()}
                </span>
              </td>
              <td className="px-6 py-4 text-right">
                <div className="flex items-center justify-end gap-3">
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
          {filteredCustomers.length === 0 && (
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
        message={`Are you sure you want to delete customer ${customerToDelete?.name || ""}? This action cannot be undone.`}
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
