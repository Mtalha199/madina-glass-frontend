import { customersApi } from "@/lib/api/customer";
import { downloadExcel, type ExportTable } from "@/components/roznamcha/exports";

/** A date (or date and time) in Pakistan time, as 2026-12-23 / 2026-12-23 14:05, so Excel sorts it. */
function pkDate(value: string | null | undefined, withTime = false) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  return withTime ? `${day} ${parts.hour}:${parts.minute}` : day;
}

/** Total of one field, to 2 decimals. */
const sum = (rows: any[], field: string) => Math.round(rows.reduce((s, r) => s + Number(r[field] || 0), 0) * 100) / 100;

const typeLabel = (type: string) => (type === "WALKIN" ? "Walk-In" : "Permanent");
const words = (value: string | null | undefined) => String(value || "").replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/**
 * Downloads every customer of the branch with their glass invoices, invoice
 * lines and receipts as one Excel file (four sheets). Returns the counts.
 */
export async function downloadAllCustomers() {
  const data = await customersApi.exportAll();
  const customers: any[] = data.customers || [];
  const invoices: any[] = data.invoices || [];
  const payments: any[] = data.payments || [];

  const customerSheet: ExportTable = {
    title: "Customers",
    columns: [{ label: "Customer" }, { label: "Phone" }, { label: "Address" }, { label: "Type" }, { label: "Bills", numeric: true }, { label: "Total billed", numeric: true }, { label: "Previous balance", numeric: true }, { label: "Previous balance date" }, { label: "Balance", numeric: true }, { label: "Customer since" }],
    rows: customers.map((c) => [c.name, c.phone, c.address || "", c.permanent ? "Permanent" : "Walk-In", c.invoiceCount, c.billed, c.previousBalance || 0, c.previousBalanceDate || "", c.balance, pkDate(c.createdAt)]),
    footer: ["Total", `${customers.length} customers`, "", "", sum(customers, "invoiceCount"), sum(customers, "billed"), sum(customers, "previousBalance"), "", sum(customers, "balance"), ""],
  };

  const invoiceSheet: ExportTable = {
    title: "Invoices",
    columns: [
      { label: "Invoice No" }, { label: "Date" }, { label: "Customer" }, { label: "Phone" }, { label: "Type" },
      { label: "Bill value", numeric: true }, { label: "Discount %", numeric: true }, { label: "Discount", numeric: true }, { label: "Carriage", numeric: true },
      { label: "Paid", numeric: true }, { label: "Balance", numeric: true }, { label: "Status" }, { label: "Delivery" },
      { label: "Driver" }, { label: "Cutter" }, { label: "Fitter" }, { label: "Address" }, { label: "Remarks" }, { label: "Made by" },
    ],
    rows: invoices.map((inv) => [
      inv.invoiceNumber, pkDate(inv.date), inv.customerName, inv.customerPhone, typeLabel(inv.customerType),
      inv.billValue, inv.discountPercent || 0, inv.discount || 0, inv.carriage || 0,
      inv.paidAmount, inv.balance, words(inv.status), words(inv.deliveryStatus),
      inv.driverName || "", inv.cutterName || "", inv.fitterName || "", inv.address || "", inv.remarks || "", inv.createdBy || "",
    ]),
    footer: ["Total", `${invoices.length} invoices`, "", "", "", sum(invoices, "billValue"), "", "", "", sum(invoices, "paidAmount"), sum(invoices, "balance"), "", "", "", "", "", "", "", ""],
  };

  const itemSheet: ExportTable = {
    title: "Invoice items",
    columns: [
      { label: "Invoice No" }, { label: "Date" }, { label: "Customer" }, { label: "Serial" }, { label: "Item" }, { label: "Type" }, { label: "mm" }, { label: "Colour" },
      { label: "W (in)", numeric: true }, { label: "H (in)", numeric: true }, { label: "Pcs", numeric: true }, { label: "Std W", numeric: true }, { label: "Std H", numeric: true },
      { label: "Sq ft", numeric: true }, { label: "Rate / sq ft", numeric: true }, { label: "Polish / sq ft", numeric: true }, { label: "Amount", numeric: true },
    ],
    rows: invoices.flatMap((inv) =>
      (inv.items || []).map((item: any) => [
        inv.invoiceNumber, pkDate(inv.date), inv.customerName, item.serial || "", item.itemName || "", item.glassType || "", item.glassThickness || "", item.glassShade || "",
        item.width, item.height, item.qtyPcs, item.sWidth, item.sHeight,
        item.totalSqft, item.rate, item.polish ? item.polishRate : 0, item.value,
      ]),
    ),
  };

  const paymentSheet: ExportTable = {
    title: "Payments",
    columns: [{ label: "Date" }, { label: "Customer" }, { label: "Phone" }, { label: "Invoice No" }, { label: "Amount", numeric: true }, { label: "Method" }, { label: "Account" }, { label: "Taken on bill" }, { label: "Reference" }, { label: "Notes" }, { label: "Received by" }],
    rows: payments.map((p) => [pkDate(p.receivedAt, true), p.customerName, p.customerPhone, p.invoiceNumber || "", p.amount, words(p.method), p.account || "", p.takenOnBill ? "Yes" : "", p.reference || "", p.notes || "", p.receivedBy || ""]),
    footer: ["Total", `${payments.length} payments`, "", "", sum(payments, "amount"), "", "", "", "", "", ""],
  };

  const branch = String(data.branch || "branch").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  await downloadExcel(`customers-${branch}-${pkDate(new Date().toISOString())}`, [customerSheet, invoiceSheet, itemSheet, paymentSheet]);
  return { customers: customers.length, invoices: invoices.length, payments: payments.length };
}
