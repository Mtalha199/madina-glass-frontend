import type { AxiosRequestConfig } from "axios";
import apiClient from "./config";

/**
 * Roznamcha (daily cashbook) API. Every figure comes from the server.
 *
 * The shop can keep several Roznamchas. Every request carries the one that
 * is open (X-Roznamcha-Id); the server checks the user may use it and only
 * ever returns that Roznamcha's records.
 */

let openBookId: number | null = null;

/** Sets the Roznamcha every following request works in (done by the Roznamcha layout). */
export function setOpenRoznamcha(id: number | null) {
  openBookId = id;
}

const bookHeaders = (): Record<string, string> => (openBookId ? { "X-Roznamcha-Id": String(openBookId) } : {});
/** Request options with the open Roznamcha added. */
const inBook = (options: AxiosRequestConfig = {}): AxiosRequestConfig => ({ ...options, headers: { ...((options.headers as Record<string, string>) || {}), ...bookHeaders() } });

export interface RoznamchaBook {
  id: number;
  name: string;
  description: string | null;
  isDefault: boolean;
  isActive: boolean;
  /** Assigned to this user (admins can also open Roznamchas they are not in). */
  isMember: boolean;
}

export interface BookMember {
  id: number;
  name: string;
  email: string;
  isActive: boolean;
  roleName: string | null;
}

export interface BookDetail extends Omit<RoznamchaBook, "isMember"> {
  createdAt: string;
  members: BookMember[];
  totals: {
    accountCount: number;
    cashBalance: number;
    bankBalance: number;
    totalBalance: number;
    todayReceived: number;
    todayPaid: number;
    transactionCount: number;
    lastDate: string | null;
  };
}

export interface BookUser extends BookMember {
  /** Their role can see the Roznamcha at all. */
  canView: boolean;
  /** Their role can manage every Roznamcha. */
  canManage: boolean;
  bookIds: number[];
}

export type EntryKind = "RECEIPT" | "PAYMENT" | "EXPENSE" | "TRANSFER" | "BILL";
export type MovementKind = EntryKind | "OPENING";
export type PartyType = "CUSTOMER" | "COMPANY" | "SUPPLIER" | "LABOUR" | "OTHER";
export type AccountKind = "CASH" | "BANK" | "OTHER";
export type PaymentMethod = "CASH" | "BANK" | "ONLINE" | "CHEQUE";
export type Period = "day" | "week" | "month";

export interface CashAccount {
  id: number;
  name: string;
  kind: AccountKind;
  openingBalance: number;
  openingDate: string;
  isDefault: boolean;
  isActive: boolean;
  notes?: string | null;
  balance?: number;
  received?: number;
  paid?: number;
  transactionCount?: number;
}

export interface Movement {
  /** Unique id: RZ-… (Roznamcha), PAY-… (customer receipt), GINV-… / AINV-… (paid at billing), OPEN-… (opening). */
  ref: string;
  source: "ENTRY" | "CUSTOMER_PAYMENT" | "GLASS_INVOICE" | "ALUMINIUM_INVOICE" | "OPENING";
  sourceId: number;
  date: string;
  at: number;
  kind: MovementKind;
  amount: number;
  accountId: number | null;
  toAccountId: number | null;
  method: string | null;
  partyType: PartyType | null;
  partyId: number | null;
  partyName: string | null;
  categoryId: number | null;
  categoryName: string | null;
  title: string | null;
  description: string | null;
  reference: string | null;
  attachmentPath: string | null;
  invoiceId?: number | null;
  invoiceNumber?: string | null;
  status: "ACTIVE" | "CANCELLED";
  editable: boolean;
  createdByName?: string | null;
  cancelReason?: string | null;
  accountAssumed?: boolean;
}

export interface RegisterRow extends Movement {
  received: number;
  paid: number;
  balance: number;
  internalTransfer: boolean;
  unassigned: boolean;
}

export interface RegisterResult {
  accounts: CashAccount[];
  scope: "all" | "account";
  from: string;
  to: string;
  openingBalance: number;
  closingBalance: number;
  totalReceived: number;
  totalPaid: number;
  /** Money received (cash / bank), expenses and payments in the range; filters do not change these. */
  summary?: { received: number; cashReceived: number; bankReceived: number; expenses: number; payments: number };
  rows: RegisterRow[];
}

export interface DayTotals { opening: number; received: number; paid: number; expenses: number; transfersIn: number; transfersOut: number; closing: number }

export interface DaySummary {
  setupNeeded: boolean;
  today: string;
  date: string;
  cash: DayTotals;
  /** Bank and other non-cash accounts together. Missing from an older backend. */
  bank?: DayTotals;
  bankBalance: number;
  accounts: { id: number; name: string; kind: AccountKind; opening: number; closing: number }[];
  allAccounts: { received: number; paid: number; expenses: number };
  transactionCount: number;
  unassignedCount: number;
  rows: RegisterRow[];
  expensesByCategory: { categoryId: number | null; name: string; total: number; count: number }[];
}

export interface Report {
  from: string;
  to: string;
  period: Period;
  totals: { received: number; paid: number; expenses: number; transfers: number; net: number; count: number };
  series: { key: string; label: string; received: number; paid: number; expenses: number }[];
  byCategory: { categoryId: number | null; name: string; total: number; count: number }[];
  labourByPerson: { partyId: number | null; name: string; total: number; count: number }[];
  byParty: { partyType: string; partyId: number | null; name: string; received: number; paid: number; count: number }[];
  byMethod: { method: string; received: number; paid: number }[];
  balances: { cashOpening: number; cashClosing: number; allOpening: number; allClosing: number };
}

export interface Category {
  id: number;
  name: string;
  isLabour: boolean;
  isActive: boolean;
  entryCount: number;
  total: number;
}

export interface PartySummary {
  id: number;
  partyType: PartyType;
  name: string;
  phone: string | null;
  notes: string | null;
  isActive: boolean;
  billed: number;
  received: number;
  paid: number;
  balance: number;
  lastDate: string | null;
  transactionCount: number;
}

export interface PartyLedger {
  partyType: PartyType;
  party: { id: number; name: string; phone: string | null };
  rows: {
    ref: string;
    date: string;
    type: string;
    description: string | null;
    method: string | null;
    accountName?: string | null;
    /** Customers: a receipt or refund recorded in another Roznamcha (counted in the balance, details hidden). */
    otherRoznamcha?: boolean;
    // Customers
    debit?: number;
    credit?: number;
    // Others
    billed?: number;
    paid?: number;
    received?: number;
    balance: number;
  }[];
  totals: { billed: number; received: number; paid?: number; balance: number };
}

export interface AuditRow {
  id: number;
  action: "CREATE" | "UPDATE" | "CANCEL" | "DELETE";
  reason: string | null;
  adminName: string | null;
  createdAt: string;
  before: Record<string, any> | null;
  after: Record<string, any> | null;
}

export interface EntryDetail extends Movement {
  accountName: string | null;
  toAccountName: string | null;
  history: AuditRow[];
}

export interface EntryInput {
  kind?: EntryKind;
  entryDate?: string;
  amount?: number;
  accountId?: number | null;
  toAccountId?: number | null;
  method?: PaymentMethod | null;
  partyType?: PartyType | null;
  partyId?: number | null;
  partyName?: string | null;
  categoryId?: number | null;
  title?: string | null;
  reference?: string | null;
  description?: string | null;
  attachmentPath?: string | null;
  invoiceId?: number | null;
  reason?: string;
}

const unwrap = <T,>(response: { data: any }): T => (response.data && "data" in response.data ? response.data.data : response.data) as T;
const clean = (params: Record<string, unknown>) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));

export const roznamchaApi = {
  summary: async (date?: string) => unwrap<DaySummary>(await apiClient.get("/roznamcha/summary", inBook({ params: clean({ date }) }))),
  register: async (params: { from: string; to: string; accountId?: string; kind?: string; method?: string; q?: string; includeCancelled?: boolean }) =>
    unwrap<RegisterResult>(await apiClient.get("/roznamcha/register", inBook({ params: clean({ ...params, includeCancelled: params.includeCancelled ? "true" : undefined }) }))),
  report: async (params: { from: string; to: string; period: Period }) => unwrap<Report>(await apiClient.get("/roznamcha/reports", inBook({ params }))),

  createEntry: async (data: EntryInput) => unwrap<Movement>(await apiClient.post("/roznamcha/entries", data, inBook())),
  getEntry: async (ref: string) => unwrap<EntryDetail>(await apiClient.get(`/roznamcha/entries/${encodeURIComponent(ref)}`, inBook())),
  updateEntry: async (ref: string, data: EntryInput) => unwrap<Movement>(await apiClient.patch(`/roznamcha/entries/${encodeURIComponent(ref)}`, data, inBook())),
  cancelEntry: async (ref: string, reason: string) => unwrap(await apiClient.post(`/roznamcha/entries/${encodeURIComponent(ref)}/cancel`, { reason }, inBook())),

  uploadAttachment: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return unwrap<{ path: string; name: string; size: number }>(await apiClient.post("/roznamcha/attachments", form, inBook({ headers: { "Content-Type": "multipart/form-data" } })));
  },
  /** Opens a receipt picture in a new tab (the file needs the signed-in user's token). */
  openAttachment: async (path: string) => {
    const name = path.split("/").pop() || "";
    const response = await apiClient.get(`/roznamcha/attachments/${encodeURIComponent(name)}`, { ...inBook(), responseType: "blob" });
    const url = URL.createObjectURL(response.data as Blob);
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },

  accounts: async () => unwrap<CashAccount[]>(await apiClient.get("/roznamcha/accounts", inBook())),
  createAccount: async (data: Partial<CashAccount>) => unwrap<CashAccount>(await apiClient.post("/roznamcha/accounts", data, inBook())),
  updateAccount: async (id: number, data: Partial<CashAccount>) => unwrap<CashAccount>(await apiClient.patch(`/roznamcha/accounts/${id}`, data, inBook())),
  deleteAccount: async (id: number) => unwrap(await apiClient.delete(`/roznamcha/accounts/${id}`, inBook())),

  categories: async () => unwrap<Category[]>(await apiClient.get("/roznamcha/categories", inBook())),
  createCategory: async (data: { name: string; isLabour?: boolean }) => unwrap<Category>(await apiClient.post("/roznamcha/categories", data, inBook())),
  updateCategory: async (id: number, data: Partial<Pick<Category, "name" | "isLabour" | "isActive">>) => unwrap<Category>(await apiClient.patch(`/roznamcha/categories/${id}`, data, inBook())),
  deleteCategory: async (id: number) => unwrap(await apiClient.delete(`/roznamcha/categories/${id}`, inBook())),

  parties: async (type: PartyType) => unwrap<PartySummary[]>(await apiClient.get("/roznamcha/parties", inBook({ params: { type } }))),
  createParty: async (data: { kind: "SUPPLIER" | "LABOUR" | "OTHER"; name: string; phone?: string; notes?: string }) => unwrap(await apiClient.post("/roznamcha/parties", data, inBook())),
  updateParty: async (id: number, data: { name?: string; phone?: string | null; notes?: string | null; isActive?: boolean }) => unwrap(await apiClient.patch(`/roznamcha/parties/${id}`, data, inBook())),
  partyLedger: async (type: PartyType, id: number) => unwrap<PartyLedger>(await apiClient.get(`/roznamcha/parties/${type}/${id}/ledger`, inBook())),

  // Roznamchas
  myBooks: async () => unwrap<{ canManage: boolean; books: RoznamchaBook[] }>(await apiClient.get("/roznamcha/my-books")),
  books: async () => unwrap<BookDetail[]>(await apiClient.get("/roznamcha/books")),
  bookUsers: async () => unwrap<BookUser[]>(await apiClient.get("/roznamcha/books/users")),
  createBook: async (data: { name: string; description?: string | null; openingCash: number; openingBank?: number | null; bankName?: string | null; openingDate?: string; memberIds?: number[] }) =>
    unwrap<BookDetail>(await apiClient.post("/roznamcha/books", data)),
  updateBook: async (id: number, data: { name?: string; description?: string | null; isActive?: boolean }) => unwrap<BookDetail>(await apiClient.patch(`/roznamcha/books/${id}`, data)),
  setBookMembers: async (id: number, memberIds: number[]) => unwrap<BookDetail>(await apiClient.put(`/roznamcha/books/${id}/members`, { memberIds })),
};

/** The server's message for a failed request, in plain words. */
export function errorText(error: unknown, fallback = "Something went wrong. Please try again.") {
  const data = (error as any)?.response?.data;
  const message = data?.message;
  if (Array.isArray(message)) return message.join(". ");
  if (typeof message === "string" && message) return message;
  if ((error as any)?.response?.status === 403) return "You don't have permission to do this. Ask the admin to give you Roznamcha access.";
  return fallback;
}
