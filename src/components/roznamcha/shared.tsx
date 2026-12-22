"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useCallback, useState } from "react";
import Toast from "@/components/ui/toast/Toast";
import { usePermissions } from "@/context/PermissionsContext";
import { roznamchaApi, errorText, type MovementKind, type PartyType } from "@/lib/api/roznamcha";
import { useRoznamchaBook } from "./BookContext";

// ---------------------------------------------------------------- formatting

export const money = (value: number | null | undefined) => {
  const v = Number(value || 0);
  const whole = Math.abs(v - Math.round(v)) < 0.005;
  const text = Math.abs(v).toLocaleString("en-PK", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
  return `${v < 0 ? "−" : ""}Rs. ${text}`;
};

/** Today in Pakistan time (the shop's day), as YYYY-MM-DD. */
export const todayPk = () => new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);

export const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const fmtDate = (date: string | null | undefined, withDay = false) => {
  if (!date) return "—";
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  const text = `${d} ${MONTHS[m - 1]} ${y}`;
  return withDay ? `${DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${text}` : text;
};

export const fmtDateTime = (value: string | null | undefined) => {
  if (!value) return "—";
  const d = new Date(value);
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

export const KIND_LABEL: Record<MovementKind, string> = {
  RECEIPT: "Received",
  PAYMENT: "Paid",
  EXPENSE: "Expense",
  TRANSFER: "Transfer",
  BILL: "Bill (owed)",
  OPENING: "Opening",
};

export const PARTY_LABEL: Record<PartyType, string> = {
  CUSTOMER: "Customer",
  COMPANY: "Aluminium company",
  SUPPLIER: "Supplier",
  LABOUR: "Labour",
  OTHER: "Other",
};

export const METHOD_LABEL: Record<string, string> = {
  CASH: "Cash",
  BANK: "Bank",
  ONLINE: "Online",
  CHEQUE: "Cheque",
  OTHER: "Other",
};

export const ACCOUNT_KIND_LABEL: Record<string, string> = { CASH: "Cash", BANK: "Bank", OTHER: "Online wallet / other" };

// ---------------------------------------------------------------- form styles

export const inputClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3.5 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:focus:border-brand-800";
export const selectClass = `${inputClass} pr-8`;
/** Same look, sized to its content (for toolbars). */
export const inlineInputClass = inputClass.replace("w-full", "w-auto");
export const textareaClass = inputClass.replace("h-11", "min-h-20 py-2.5");
export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50";
export const outlineButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-white/[0.03]";
export const linkButton = "text-sm font-medium text-brand-500 hover:underline disabled:opacity-50 dark:text-brand-400";

export function Field({ label, hint, required, children, className = "" }: { label: string; hint?: React.ReactNode; required?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
        {label}
        {required && <span className="text-gray-400"> *</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">{hint}</span>}
    </label>
  );
}

export function ErrorBox({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400">{children}</div>;
}

export function Notice({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "warning" }) {
  const styles = tone === "warning"
    ? "border-warning-200 bg-warning-50 text-warning-800 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-300"
    : "border-brand-100 bg-brand-50 text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300";
  return <div className={`rounded-lg border px-4 py-3 text-sm ${styles}`}>{children}</div>;
}

// ---------------------------------------------------------------- layout

export function Card({ title, description, action, children, className = "", padded = true }: { title?: string; description?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string; padded?: boolean }) {
  return (
    <section className={`rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03] ${padded ? "p-5 sm:p-6" : ""} ${className}`}>
      {(title || action) && (
        <div className={`flex flex-wrap items-start justify-between gap-3 ${padded ? "mb-4" : "px-5 pt-5 pb-4 sm:px-6"}`}>
          <div>
            {title && <h2 className="text-base font-semibold text-brand-500 dark:text-brand-400">{title}</h2>}
            {description && <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Kpi({ label, value, footer, tone = "plain" }: { label: string; value: string; footer?: React.ReactNode; tone?: "plain" | "accent" | "danger" }) {
  const box = tone === "accent"
    ? "border-brand-200 bg-brand-50/60 dark:border-brand-500/30 dark:bg-brand-500/10"
    : tone === "danger"
      ? "border-error-200 bg-error-50/60 dark:border-error-500/30 dark:bg-error-500/10"
      : "border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]";
  return (
    <div className={`rounded-2xl border p-4 sm:p-5 ${box}`}>
      <p className="text-sm font-medium text-gray-600 dark:text-gray-400">{label}</p>
      <p className={`mt-1.5 text-xl font-bold tracking-tight sm:text-2xl ${tone === "danger" ? "text-error-700 dark:text-error-400" : "text-gray-900 dark:text-white"}`}>{value}</p>
      {footer && <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">{footer}</div>}
    </div>
  );
}

/** Money in / out marker: an arrow and a word, never colour alone. */
export function FlowTag({ kind, cancelled }: { kind: MovementKind; cancelled?: boolean }) {
  const isIn = kind === "RECEIPT" || kind === "OPENING";
  const neutral = kind === "TRANSFER" || kind === "BILL";
  const style = cancelled
    ? "bg-gray-100 text-gray-500 line-through dark:bg-white/5 dark:text-gray-400"
    : neutral
      ? "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
      : isIn
        ? "bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400"
        : "bg-warning-50 text-warning-800 dark:bg-warning-500/15 dark:text-warning-300";
  const arrow = neutral ? "⇄" : isIn ? "↓" : "↑";
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${style}`}>
      <span aria-hidden>{arrow}</span>
      {KIND_LABEL[kind]}
    </span>
  );
}

const TABS = [
  { href: "/admin/roznamcha", label: "Dashboard" },
  { href: "/admin/roznamcha/new", label: "Add Transaction" },
  { href: "/admin/roznamcha/register", label: "Daily Register" },
  { href: "/admin/roznamcha/expenses", label: "Expenses" },
  { href: "/admin/roznamcha/categories", label: "Expense Categories" },
  { href: "/admin/roznamcha/accounts", label: "Cash & Bank" },
  { href: "/admin/roznamcha/parties", label: "Party Ledger" },
  { href: "/admin/roznamcha/reports", label: "Reports" },
];

export function RoznamchaTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Roznamcha pages" className="-mx-1 mb-6 overflow-x-auto pb-1">
      <ul className="flex min-w-max gap-1 rounded-xl bg-gray-100 p-1 dark:bg-white/[0.04]">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`block rounded-lg px-3.5 py-2 text-sm font-medium transition ${active ? "bg-white text-brand-600 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"}`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Roznamcha</p>
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white/90 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** Shows the page only to people with Roznamcha access. The server checks again on every request. */
export function RoznamchaGate({ children, need = "roznamcha.view" }: { children: React.ReactNode; need?: string }) {
  const { hasPermission, isLoading } = usePermissions();
  if (isLoading) return <div className="h-64 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />;
  if (!hasPermission(need)) {
    return (
      <Card>
        <p className="py-10 text-center text-sm text-gray-600 dark:text-gray-400">
          You don&apos;t have access to the Roznamcha. Ask the admin to turn on the Roznamcha permissions for your role in Roles &amp; Permissions.
        </p>
      </Card>
    );
  }
  return <>{children}</>;
}

export function useCan() {
  const { hasPermission } = usePermissions();
  // A closed Roznamcha can be looked at but not changed.
  const open = useRoznamchaBook()?.book?.isActive !== false;
  return {
    create: open && hasPermission("roznamcha.create"),
    update: open && hasPermission("roznamcha.update"),
    cancel: open && hasPermission("roznamcha.delete"),
  };
}

export function useToast() {
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" | "warning" } | null>(null);
  const show = useCallback((message: string, type: "success" | "error" | "info" | "warning" = "success") => setToast({ message, type }), []);
  const node = toast ? <Toast message={toast.message} type={toast.type} isVisible onClose={() => setToast(null)} /> : null;
  return { show, node };
}

export function AttachmentButton({ path }: { path: string | null | undefined }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");
  if (!path) return null;
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        className={linkButton}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setFailed("");
          try {
            await roznamchaApi.openAttachment(path);
          } catch (e) {
            setFailed(errorText(e, "Could not open the file"));
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Opening…" : "View receipt"}
      </button>
      {failed && <span className="text-xs text-error-600">{failed}</span>}
    </span>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">{children}</p>;
}

export const th = "px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-gray-600 dark:text-gray-400";
export const td = "px-3 py-2.5 text-sm text-gray-800 dark:text-gray-200";
