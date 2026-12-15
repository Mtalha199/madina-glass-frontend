"use client";

import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/ui/button/Button";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { Modal } from "@/components/ui/modal";
import {
  aluminiumApi,
  AluminiumBranch,
  AluminiumCompany,
  AluminiumCompanyItem,
  AluminiumInvoice,
  AluminiumPriceItem,
  AluminiumStockEntry,
  AluminiumWindowType,
} from "@/lib/api/aluminium";
import { PlusIcon, TrashBinIcon } from "@/icons";
import Skeleton from "@/components/ui/skeleton/Skeleton";
import QuotationForm, { AluminiumQuotation } from './QuotationForm';
import AluminiumStockView from './AluminiumStockView';
import AluminiumQuotationsView from './AluminiumQuotationsView';
import AluminiumDocumentModal, { type AluminiumCopy } from './AluminiumDocument';


const emptyStockForm = () => ({
  companyId: "",
  companyItemId: "",
  profileQuery: "",
  type: "",
  length: "",
  unit: "PCS",
  quantity: 0,
  reference: "",
  notes: "",
});

const emptyPriceForm = () => ({
  type: "",
  length: "",
  unit: "ft",
  purchaseRate: 0,
  saleRate: 0,
  isActive: true,
});


function toMoney(value: number) {
  return `Rs. ${Number(value || 0).toLocaleString()}`;
}

function normalizeBranch(row: any): AluminiumBranch | null {
  if (row?.branch && row.branch.id) return row.branch;
  if (row?.branchName || row?.branchCode) {
    return {
      id: Number(row.branchId || 0),
      name: row.branchName || "Unassigned",
      address: row.branchAddress || row.address || null,
      code: row.branchCode || "",
    };
  }
  return null;
}

function normalizePriceItem(row: any): AluminiumPriceItem | null {
  if (row?.priceItem && row.priceItem.id) return row.priceItem;
  if (row?.priceType || row?.priceLength) {
    return {
      id: Number(row.priceItemId || 0),
      branchId: row.branchId ? Number(row.branchId) : null,
      type: row.priceType || row.type || "",
      length: row.priceLength || row.length || "",
      unit: row.priceUnit || row.unit || "ft",
      purchaseRate: Number(row.pricePurchaseRate || row.purchaseRate || 0),
      saleRate: Number(row.priceSaleRate || row.saleRate || 0),
      isActive: Boolean(row.priceIsActive ?? row.isActive ?? true),
      branch: normalizeBranch(row) || undefined,
    };
  }
  if (row?.type && row?.length) {
    return {
      id: Number(row.id || row.priceItemId || 0),
      branchId: row.branchId ? Number(row.branchId) : null,
      type: row.type || "",
      length: row.length || "",
      unit: row.unit || "ft",
      purchaseRate: Number(row.purchaseRate || 0),
      saleRate: Number(row.saleRate || 0),
      isActive: Boolean(row.isActive ?? true),
      branch: normalizeBranch(row) || undefined,
    };
  }
  return null;
}

function normalizeStockEntry(row: any): AluminiumStockEntry {
  return {
    ...row,
    branch: normalizeBranch(row) || undefined,
    priceItem: normalizePriceItem(row) || undefined,
  };
}

function normalizeInvoiceLine(row: any) {
  return {
    ...row,
    priceItem: normalizePriceItem(row) || undefined,
  };
}

function normalizeInvoice(row: any): AluminiumInvoice {
  return {
    ...row,
    branch: normalizeBranch(row) || undefined,
    items: Array.isArray(row?.items) ? row.items.map(normalizeInvoiceLine) : [],
  };
}

const PDF_RATE_COLUMNS = [
  "Natural",
  "H23/Pc Rail",
  "Brown/Pc Sahara",
  "Black/Multi/SS Dull",
  "Designer",
  "C.Shine",
];

type ParsedPdfRow = {
  id: string;
  type: string;
  thickness: string;
  rates: Array<number | null>;
  rawLine: string;
};

function parsePdfPriceRows(text: string): ParsedPdfRow[] {
  const thicknessPattern = /^(STD|NOR|STd|Nor|[0-9]+(?:\.[0-9]+)?MM)$/i;
  const rows: ParsedPdfRow[] = [];

  String(text || "")
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .forEach((line) => {
      const tokens = line.split(" ").filter(Boolean);
      const thicknessIndex = tokens.findIndex((token, idx) => idx > 0 && thicknessPattern.test(token));
      if (thicknessIndex <= 0) return;

      const type = tokens.slice(0, thicknessIndex).join(" ").trim();
      const thickness = tokens[thicknessIndex].toUpperCase();
      const rateTokens = tokens.slice(thicknessIndex + 1);
      const rates = rateTokens
        .map((token) => Number(String(token).replace(/,/g, "")))
        .filter((n) => !Number.isNaN(n));

      if (!type || rates.length === 0) return;

      rows.push({
        id: `${rows.length + 1}`,
        type,
        thickness,
        rates: [...rates.slice(0, 6), ...Array(Math.max(0, 6 - rates.length)).fill(null)],
        rawLine: line,
      });
    });

  return rows;
}

function PdfImportModal({
  isOpen,
  onClose,
  onImport,
}: {
  isOpen: boolean;
  onClose: () => void;
  onImport: (items: Array<{ type: string; length: string; unit: string; purchaseRate: number; saleRate: number; isActive: boolean }>) => Promise<void>;
}) {
  const [selectedColumn, setSelectedColumn] = useState(0);
  const [parsedRows, setParsedRows] = useState<ParsedPdfRow[]>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setSelectedColumn(0);
    setParsedRows([]);
    setSelectedIds({});
    setError(null);
    setFileName("");
  }, [isOpen]);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setFileName(file.name);
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const data = new Uint8Array(await file.arrayBuffer());
      const pdf = await pdfjs.getDocument({ data }).promise;
      let fullText = "";
      for (let pageIndex = 1; pageIndex <= pdf.numPages; pageIndex += 1) {
        const page = await pdf.getPage(pageIndex);
        const content = await page.getTextContent();
        const pageText = content.items
          .map((item: any) => ("str" in item ? item.str : ""))
          .join(" ")
          .replace(/\s+/g, " ")
          .trim();
        if (pageText) fullText += `${pageText}\n`;
      }
      const rows = parsePdfPriceRows(fullText);
      setParsedRows(rows);
      setSelectedIds(Object.fromEntries(rows.map((row) => [row.id, true])));
      if (!rows.length) {
        setError("No table rows were extracted. If this PDF is image-only, it may need OCR before importing.");
      }
    } catch (err) {
      console.error(err);
      setError("Unable to read the PDF file.");
      setParsedRows([]);
      setSelectedIds({});
    } finally {
      setLoading(false);
    }
  };

  const selectedRows = parsedRows.filter((row) => selectedIds[row.id]);

  const handleImport = async () => {
    if (selectedRows.length === 0) return;
    await onImport(
      selectedRows.map((row) => ({
        type: row.type,
        length: row.thickness,
        unit: "MM",
        purchaseRate: Number(row.rates[selectedColumn] || row.rates.find((rate) => Number(rate || 0) > 0) || 0),
        saleRate: Number(row.rates[selectedColumn] || row.rates.find((rate) => Number(rate || 0) > 0) || 0),
        isActive: true,
      }))
    );
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-[1200px] m-4">
      <div className="bg-white dark:bg-gray-900 rounded-3xl p-6 max-h-[95vh] overflow-y-auto">
        <h4 className="text-2xl font-semibold mb-4">Import Aluminium Price List PDF</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <Label>Rate Column</Label>
            <select className="w-full border rounded-xl p-2 bg-transparent" value={selectedColumn} onChange={(e) => setSelectedColumn(Number(e.target.value))}>
              {PDF_RATE_COLUMNS.map((label, index) => (
                <option key={label} value={index}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label>PDF File</Label>
            <input
              type="file"
              accept="application/pdf"
              className="w-full border rounded-xl p-2 bg-transparent"
              onChange={(e) => void handleFile(e.target.files?.[0] || null)}
            />
          </div>
        </div>

        {fileName && <p className="text-sm text-gray-500 mb-2">Loaded: {fileName}</p>}
        {loading && <p className="text-sm text-gray-500 mb-2">Reading PDF...</p>}
        {error && <p className="text-sm text-red-500 mb-2">{error}</p>}

        <div className="max-h-[55vh] overflow-auto border rounded-2xl">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800 sticky top-0">
              <tr>
                <th className="p-3"></th>
                <th className="p-3">Profile Name</th>
                <th className="p-3">Thick</th>
                {PDF_RATE_COLUMNS.map((label) => (
                  <th className="p-3" key={label}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {parsedRows.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedIds[row.id])}
                      onChange={(e) => setSelectedIds((prev) => ({ ...prev, [row.id]: e.target.checked }))}
                    />
                  </td>
                  <td className="p-3 font-medium">{row.type}</td>
                  <td className="p-3">{row.thickness}</td>
                  {row.rates.map((rate, idx) => (
                    <td className="p-3" key={`${row.id}-${idx}`}>
                      {rate ?? "-"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end gap-3 mt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" onClick={() => void handleImport()} disabled={!selectedRows.length}>
            Import Selected
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function AluminiumStockModal({
  isOpen,
  companies,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  companies: AluminiumCompany[];
  onClose: () => void;
  onSubmit: (data: any) => Promise<void>;
}) {
  const [form, setForm] = useState(emptyStockForm());
  const [companyItems, setCompanyItems] = useState<AluminiumCompanyItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedCompany = useMemo(
    () => companies.find((company) => String(company.id) === String(form.companyId)) || null,
    [companies, form.companyId]
  );

  useEffect(() => {
    if (!isOpen) return;
    setCompanyItems([]);
    setForm({
      companyId: String(companies[0]?.id || ""),
      companyItemId: "",
      profileQuery: "",
      type: "",
      length: "",
      unit: "PCS",
      quantity: 0,
      reference: "",
      notes: "",
    });
  }, [isOpen, companies]);

  useEffect(() => {
    if (!isOpen || !form.companyId) return;

    const loadCompanyItems = async () => {
      setLoadingItems(true);
      try {
        const res = await aluminiumApi.getCompanyItems(Number(form.companyId));
        setCompanyItems(res.data || res || []);
      } catch (error) {
        console.error("Failed to load company items", error);
        setCompanyItems([]);
      } finally {
        setLoadingItems(false);
      }
    };

    void loadCompanyItems();
  }, [isOpen, form.companyId]);

  const filteredItems = useMemo(() => {
    const query = String(form.profileQuery || "").trim().toLowerCase();
    if (!query) return companyItems;
    return companyItems.filter((item) => {
      const haystack = `${item.profileName} ${item.thickness} ${item.type} ${item.amount}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [companyItems, form.profileQuery]);

  const handleCompanyChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      companyId: value,
      companyItemId: "",
      profileQuery: "",
      type: "",
      length: "",
      quantity: 0,
    }));
    setCompanyItems([]);
  };

  useEffect(() => {
    if (!selectedCompany && companies.length > 0 && !form.companyId) {
      setForm((prev) => ({ ...prev, companyId: String(companies[0]?.id || "") }));
    }
  }, [companies, form.companyId, selectedCompany]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.companyId || !form.companyItemId || !form.type.trim() || !form.length.trim() || Number(form.quantity || 0) <= 0) return;

    setSaving(true);
    try {
      await onSubmit({
        companyId: Number(form.companyId),
        companyItemId: Number(form.companyItemId),
        type: form.type.trim(),
        length: form.length.trim(),
        unit: form.unit.trim() || "PCS",
        quantity: Number(form.quantity || 0),
        reference: form.reference.trim() || undefined,
        notes: form.notes.trim() || undefined,
      });
      setForm(emptyStockForm());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const selectedItem = companyItems.find((item) => String(item.id) === form.companyItemId) || null;
  const purchaseValue = Number(form.quantity || 0) * Number(form.length || 0) * Number(selectedItem?.amount || 0);
  const canSave = Boolean(form.companyId && form.companyItemId && form.length.trim() && Number(form.quantity || 0) > 0);
  const fieldClass = "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 shadow-theme-xs focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-[760px] m-4">
      <form onSubmit={handleSubmit} className="flex max-h-[92vh] flex-col overflow-hidden rounded-3xl bg-white dark:bg-gray-900">
        <header className="border-b border-gray-200 px-6 py-5 pr-20 dark:border-gray-800">
          <h4 className="text-xl font-semibold text-gray-900 dark:text-white">Add Aluminium Stock</h4>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Record a purchase. Quotations cut from these pieces before asking you to buy more.</p>
        </header>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <Label>Company</Label>
              <select className={fieldClass} value={form.companyId} onChange={(e) => handleCompanyChange(e.target.value)}>
                <option value="">Select company</option>
                {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
              </select>
            </div>
            <div>
              <Label>Profile</Label>
              <Input
                list="company-item-options"
                value={form.profileQuery}
                disabled={!form.companyId || loadingItems}
                onChange={(e) => {
                  const value = e.target.value;
                  const match = filteredItems.find(
                    (item) =>
                      `${item.profileName} | ${item.thickness} | ${item.type} | Rs. ${Number(item.amount || 0).toLocaleString()}` === value
                  );
                  setForm((prev) => ({
                    ...prev,
                    profileQuery: value,
                    companyItemId: match ? String(match.id) : "",
                    type: match?.profileName || "",
                    // Prefill the piece length from the profile's bar length.
                    length: match?.barLengthFeet && !prev.length.trim() ? String(match.barLengthFeet) : prev.length,
                  }));
                }}
                placeholder={loadingItems ? "Loading profiles..." : "Search profile, gauge or colour"}
              />
              <datalist id="company-item-options">
                {filteredItems.map((item) => (
                  <option key={item.id} value={`${item.profileName} | ${item.thickness} | ${item.type} | Rs. ${Number(item.amount || 0).toLocaleString()}`} />
                ))}
              </datalist>
            </div>
          </div>

          {selectedItem && <div className="grid grid-cols-2 gap-4 rounded-xl bg-gray-50 p-4 text-sm dark:bg-white/[0.03] sm:grid-cols-4">
            <div><p className="text-xs text-gray-500">Profile</p><p className="mt-0.5 font-medium text-gray-900 dark:text-white">{selectedItem.profileName}</p></div>
            <div><p className="text-xs text-gray-500">Gauge · Colour</p><p className="mt-0.5 font-medium text-gray-900 dark:text-white">{selectedItem.thickness} · {selectedItem.type}</p></div>
            <div><p className="text-xs text-gray-500">Rate</p><p className="mt-0.5 font-medium text-gray-900 dark:text-white">{toMoney(Number(selectedItem.amount || 0))} / ft</p></div>
            <div><p className="text-xs text-gray-500">Bar length</p><p className="mt-0.5 font-medium text-gray-900 dark:text-white">{selectedItem.barLengthFeet ? `${selectedItem.barLengthFeet} ft` : "Not set"}</p></div>
          </div>}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <Label>Length of One Piece (ft)</Label>
              <Input type="number" min="0" step={0.01} value={form.length} onChange={(e) => setForm({ ...form, length: e.target.value })} placeholder="e.g. 18" />
            </div>
            <div>
              <Label>Number of Pieces</Label>
              <Input type="number" min="1" step={1} value={form.quantity || ""} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} placeholder="e.g. 20" />
            </div>
            <div>
              <Label>Reference</Label>
              <Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Supplier bill no." />
            </div>
          </div>

          <div>
            <Label>Notes</Label>
            <textarea
              rows={3}
              className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
              placeholder="Optional"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>
        </div>
        <footer className="flex flex-col gap-3 border-t border-gray-200 px-6 py-4 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-gray-500">{selectedItem && purchaseValue > 0 ? <>Stock value: <span className="font-semibold text-gray-900 dark:text-white">{toMoney(purchaseValue)}</span></> : "Choose a profile, piece length and number of pieces."}</p>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving || !canSave}>{saving ? "Saving..." : "Save Stock"}</Button>
          </div>
        </footer>
      </form>
    </Modal>
  );
}

function DeleteStockModal({
  isOpen,
  stockEntry,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  stockEntry: AluminiumStockEntry | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmText("");
    setDeleting(false);
  }, [isOpen, stockEntry]);

  const isAllowed = confirmText.trim().toUpperCase() === "DELETE";

  const handleConfirm = async () => {
    if (!stockEntry || !isAllowed) return;
    setDeleting(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-[680px] m-4">
      <div className="bg-white dark:bg-gray-900 rounded-3xl p-6">
        <div className="flex items-start gap-4 mb-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400">
            <TrashBinIcon className="h-6 w-6" />
          </div>
          <div>
            <h4 className="text-2xl font-semibold">Delete Stock Record</h4>
            <p className="text-sm text-gray-500 mt-1">
              This will permanently remove the selected stock entry from the list.
            </p>
          </div>
        </div>

        {stockEntry && (
          <div className="mb-5 rounded-2xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-gray-500">Profile</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {stockEntry.companyProfileName || stockEntry.priceItem?.type || "-"} {stockEntry.priceItem?.length ? `(${stockEntry.priceItem.length} ft)` : ""}
                </p>
              </div>
              <div>
                <p className="text-gray-500">Quantity</p>
                <p className="font-medium text-gray-900 dark:text-white">{stockEntry.quantity}</p>
              </div>
              <div>
                <p className="text-gray-500">Remaining</p>
                <p className="font-medium text-gray-900 dark:text-white">{stockEntry.remainingQuantity}</p>
              </div>
              <div>
                <p className="text-gray-500">Reference</p>
                <p className="font-medium text-gray-900 dark:text-white">{stockEntry.reference || "-"}</p>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <Label>Type DELETE to confirm</Label>
          <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" />
          <p className="text-xs text-gray-500">
            Deletion is only enabled after typing <span className="font-semibold">DELETE</span>.
          </p>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={deleting}>
            Cancel
          </Button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={!isAllowed || deleting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-5 py-3.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleting ? "Deleting..." : "Delete Stock"}
          </button>
        </div>
      </div>
    </Modal>
  );
}



export default function AluminiumPageContent({ view = "stock" }: { view?: "stock" | "invoices" }) {
  const [companies, setCompanies] = useState<AluminiumCompany[]>([]);
  const [windowTypes, setWindowTypes] = useState<AluminiumWindowType[]>([]);
  const [stockEntries, setStockEntries] = useState<AluminiumStockEntry[]>([]);
  const [invoices, setInvoices] = useState<AluminiumInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [pdfImportOpen, setPdfImportOpen] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [quotations, setQuotations] = useState<AluminiumQuotation[]>([]);
  const [editingQuotation, setEditingQuotation] = useState<AluminiumQuotation | null>(null);
  // The quotation / invoice open in the document viewer.
  const [documentView, setDocumentView] = useState<{ quotationId?: number; invoiceId?: number | null; copy: AluminiumCopy } | null>(null);
  const [downloadRequest, setDownloadRequest] = useState<{ key: number; copy: AluminiumCopy } | null>(null);
  const [deleteStockEntry, setDeleteStockEntry] = useState<AluminiumStockEntry | null>(null);
  const [deletingQuotationId, setDeletingQuotationId] = useState<number | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [companyRes, stockRes, invoiceRes, windowTypesRes, quotationRes] = await Promise.all([
        aluminiumApi.getCompanies(),
        aluminiumApi.getStock(),
        view === "invoices" ? aluminiumApi.getInvoices() : Promise.resolve([]),
        aluminiumApi.getWindowTypes(),
        view === 'invoices' ? aluminiumApi.getQuotations() : Promise.resolve([]),
      ]);
      setCompanies(companyRes.data || companyRes || []);
      setStockEntries((stockRes.data || stockRes || []).map(normalizeStockEntry));
      setInvoices((invoiceRes.data || invoiceRes || []).map(normalizeInvoice));
      setWindowTypes(windowTypesRes.data || windowTypesRes || []);
      setQuotations(quotationRes.data || quotationRes || []);
    } catch (error) {
      console.error("Failed to load aluminium data", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [view]);

  // Drafts only: a confirmed quotation has an invoice, stock movements and
  // a ledger entry, so it is never offered for deletion (backend refuses too).
  const handleDeleteQuotation = async (quote: AluminiumQuotation) => {
    if (quote.convertedInvoiceId) return;
    if (!window.confirm(`Delete saved quotation ${quote.quotationNumber} for ${quote.payload.customerName}? This cannot be undone.`)) return;
    setDeletingQuotationId(quote.id);
    try {
      await aluminiumApi.deleteQuotation(quote.id);
      setQuotations((current) => current.filter((row) => row.id !== quote.id));
    } catch (error) {
      const message = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
      window.alert(Array.isArray(message) ? message.join(", ") : message || "Unable to delete this quotation. Please try again.");
    } finally {
      setDeletingQuotationId(null);
    }
  };

  const handleRefresh = async () => {
    await loadData();
  };

  const handleCreateStock = async (data: any) => {
    await aluminiumApi.addStock(data);
    await handleRefresh();
  };

  const handleCreatePriceItem = async (data: any) => {
    await aluminiumApi.createPriceItem(data);
    await handleRefresh();
  };

  const handleImportPdfRows = async (items: Array<{ type: string; length: string; unit: string; purchaseRate: number; saleRate: number; isActive: boolean }>) => {
    await aluminiumApi.seedPriceList(items);
    await handleRefresh();
  };


  const handleDeleteStock = async () => {
    if (!deleteStockEntry) return;
    await aluminiumApi.deleteStock(deleteStockEntry.id);
    setDeleteStockEntry(null);
    await handleRefresh();
  };

  const handleOpenInvoice = (invoiceId: number, copy: AluminiumCopy = "QUOTATION") => {
    setDownloadRequest(null);
    setDocumentView({ invoiceId, copy });
  };

  const handleOpenQuotation = (quotation: AluminiumQuotation) => {
    setDownloadRequest(null);
    setDocumentView({ quotationId: quotation.id, invoiceId: quotation.convertedInvoiceId, copy: "QUOTATION" });
  };

  const handleDownloadDocument = (invoiceId: number | null, copy: AluminiumCopy, quotation?: AluminiumQuotation) => {
    setDocumentView({ quotationId: quotation?.id, invoiceId, copy });
    setDownloadRequest({ key: Date.now(), copy });
  };

  // A confirmed bill's quotation, found by id or by its invoice.
  const documentQuotation = documentView
    ? quotations.find((q) => (documentView.quotationId ? q.id === documentView.quotationId : documentView.invoiceId && q.convertedInvoiceId === documentView.invoiceId)) || null
    : null;

  if (loading) {
    return (
      <div>
        <PageHeader title={view === "stock" ? "Aluminium Stock" : "Aluminium Quotations"} subtitle="Loading aluminium data..." />
        <Skeleton variant="rectangular" height={420} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={view === "stock" ? "Aluminium Stock" : "Aluminium Quotations"}
        subtitle={view === "stock" ? "Bars and off-cuts available for quotations. Confirmed quotations deduct from here automatically." : "Enter the window size and get materials, cutting and the full amount. Save as a draft or confirm to bill the customer."}
        breadcrumbs={[
          { label: "Dashboard", href: "/admin/dashboard" },
          { label: view === "stock" ? "Aluminium Stock" : "Aluminium Quotations" },
        ]}
        action={
          <div className="flex gap-2 flex-wrap">
            {view === "stock" && <Button onClick={() => setStockModalOpen(true)}>
              <PlusIcon className="w-4 h-4 mr-2" />
              Add Stock
            </Button>}
            {view === "invoices" && <Button onClick={() => { setEditingQuotation(null); setInvoiceModalOpen(true); }}>
              <PlusIcon className="w-4 h-4 mr-2" />
              New Quotation
            </Button>}
          </div>
        }
      />

      {view === "stock" && <AluminiumStockView entries={stockEntries} companies={companies} onAdd={() => setStockModalOpen(true)} onDelete={setDeleteStockEntry} />}

      {view === "invoices" && (
        <AluminiumQuotationsView
          quotations={quotations}
          invoices={invoices}
          windowTypes={windowTypes}
          deletingId={deletingQuotationId}
          onCreate={() => { setEditingQuotation(null); setInvoiceModalOpen(true); }}
          onEdit={(quote) => { setEditingQuotation(quote); setInvoiceModalOpen(true); }}
          onDelete={(quote) => void handleDeleteQuotation(quote)}
          onView={(invoiceId) => handleOpenInvoice(invoiceId)}
          onViewQuotation={handleOpenQuotation}
          onDownload={handleDownloadDocument}
        />
      )}

      <PdfImportModal
        isOpen={pdfImportOpen}
        onClose={() => setPdfImportOpen(false)}
        onImport={handleImportPdfRows}
      />

      <AluminiumStockModal
        isOpen={stockModalOpen}
        companies={companies}
        onClose={() => setStockModalOpen(false)}
        onSubmit={handleCreateStock}
      />


      <QuotationForm
        isOpen={invoiceModalOpen}
        quotation={editingQuotation}
        stockEntries={stockEntries}
        windowTypes={windowTypes}
        onClose={() => setInvoiceModalOpen(false)}
        onSaved={async (invoiceId) => { await handleRefresh(); if (invoiceId) handleOpenInvoice(invoiceId); }}
      />

      <AluminiumDocumentModal
        isOpen={Boolean(documentView)}
        onClose={() => { setDocumentView(null); setDownloadRequest(null); }}
        quotation={documentQuotation}
        invoiceId={documentView?.invoiceId || documentQuotation?.convertedInvoiceId || null}
        initialCopy={documentView?.copy}
        windowTypes={windowTypes}
        downloadRequest={downloadRequest}
        onDownloadHandled={() => setDownloadRequest(null)}
      />

      <DeleteStockModal
        isOpen={Boolean(deleteStockEntry)}
        stockEntry={deleteStockEntry}
        onClose={() => setDeleteStockEntry(null)}
        onConfirm={handleDeleteStock}
      />
    </div>
  );
}
