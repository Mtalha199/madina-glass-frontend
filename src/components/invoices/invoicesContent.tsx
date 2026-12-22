"use client";
import React, { useState } from "react";
import PageHeader from "../common/PageHeader";

import Button from "../ui/button/Button";

import { PlusIcon } from "@/icons";
import PermissionWrapper from "../permissions/PermissionWrapper";
import { usePermissions } from "@/context/PermissionsContext";
import InvoicesList from "./InvoiceList";
import CreateInvoiceModal from "./CreateInvoiceModal";

export default function InvoicesPageContent({
  presetCreateType,
  lockCreateType = false,
  autoOpenCreate = false,
  listFilterType = "ALL",
}: {
  presetCreateType?: "CUSTOMER" | "WALKIN";
  lockCreateType?: boolean;
  autoOpenCreate?: boolean;
  listFilterType?: "ALL" | "CUSTOMER" | "WALKIN";
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const { hasPermission, isLoading } = usePermissions();
  const canView = hasPermission("invoice.view");
  const canCreate = hasPermission("invoice.create");

  React.useEffect(() => {
    if (autoOpenCreate && canCreate) setIsModalOpen(true);
  }, [autoOpenCreate, canCreate]);

  const handleCreateInvoice = () => setIsModalOpen(true);
  const handleSuccess = () => setRefreshKey((prev) => prev + 1);

  return (
    <div>
      <PageHeader
        title="Sales Invoices"
        subtitle="Generate and manage customer bills for Glass & Aluminium."
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Invoices" },
        ]}
        action={
          <div className="flex gap-2">
            {!lockCreateType && (
              <>
                <Button variant="outline" onClick={() => (window.location.href = "/admin/invoice/customer")}>
                  Customer Invoice
                </Button>
                <Button variant="outline" onClick={() => (window.location.href = "/admin/invoice/walkin")}>
                  Walk-In Invoice
                </Button>
              </>
            )}
            <PermissionWrapper permissions="invoice.create">
              <Button startIcon={<PlusIcon />} onClick={handleCreateInvoice}>
                {presetCreateType ? `Create ${presetCreateType} Bill` : "Create New Bill"}
              </Button>
            </PermissionWrapper>
          </div>
        }
      />
      
      {!isLoading && !canView ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-600 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400">
          {canCreate
            ? "You can create bills, but not see the invoice list. Ask the admin to turn on \"invoice.view\" for your role in Roles & Permissions."
            : "You don't have access to glass invoices. Ask the admin to turn on the invoice permissions for your role in Roles & Permissions."}
        </div>
      ) : (
        <InvoicesList refreshTrigger={refreshKey} filterType={listFilterType} />
      )}

      <CreateInvoiceModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleSuccess}
        presetCustomerType={presetCreateType}
        lockCustomerType={lockCreateType}
      />
    </div>
  );
}
