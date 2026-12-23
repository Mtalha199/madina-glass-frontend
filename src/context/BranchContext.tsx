"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";
import { usePermissions } from "./PermissionsContext";
import { branchApi, type Branch } from "@/lib/api/branch";
import { setActiveBranchId } from "@/lib/api/config/branch-header";
import { setOpenRoznamcha } from "@/lib/api/roznamcha";

/**
 * The open branch for the whole app. A branch is a Roznamcha: its users see
 * only its Roznamcha, glass and aluminium bills, estimates, quotations,
 * stock and customer ledgers. Every request carries the open branch, and
 * switching shows the pages again from scratch, so nothing from the
 * previous branch stays on screen.
 */

interface BranchState {
  /** False until the user's branches are known. */
  ready: boolean;
  branch: Branch | null;
  branches: Branch[];
  /** Can open every branch (roznamcha.manage). */
  canManage: boolean;
  error: string;
  switchTo: (id: number) => void;
  reload: () => Promise<void>;
}

const BranchContext = createContext<BranchState | null>(null);

export function useBranch() {
  return useContext(BranchContext);
}

// The same key the Roznamcha used, so the last Roznamcha opened stays the open branch.
const storageKey = (userId: number) => `roznamcha.book.${userId}`;

function readStored(userId: number) {
  try {
    const value = Number(window.localStorage.getItem(storageKey(userId)));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function store(userId: number, id: number) {
  try {
    window.localStorage.setItem(storageKey(userId), String(id));
  } catch {
    // Private mode: the choice just isn't remembered.
  }
}

/** The branch to open: the last one used if still allowed, else the user's own, else the main one. */
function pick(branches: Branch[], stored: number | null) {
  const remembered = branches.find((b) => b.id === stored);
  if (remembered) return remembered;
  const open = branches.filter((b) => b.isActive);
  return open.find((b) => b.isDefault && b.isMember) || open.find((b) => b.isMember) || open.find((b) => b.isDefault) || open[0] || branches[0] || null;
}

const openBranch = (id: number | null) => {
  setActiveBranchId(id);
  setOpenRoznamcha(id);
};

export function BranchProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { profile, isLoading: permissionsLoading } = usePermissions();
  const userId = profile?.id ?? 0;

  const [branches, setBranches] = useState<Branch[] | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [branchId, setBranchId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    if (!userId) return;
    setError("");
    try {
      const result = await branchApi.mine();
      const chosen = pick(result.books, readStored(userId));
      // Set before the pages show, so their first requests already go to this branch.
      openBranch(chosen?.id ?? null);
      if (chosen) store(userId, chosen.id);
      setCanManage(result.canManage);
      setBranches(result.books);
      setBranchId(chosen?.id ?? null);
    } catch (e: any) {
      setError(e?.response?.data?.message && typeof e.response.data.message === "string" ? e.response.data.message : "Could not load your branches.");
      setBranches([]);
    }
  }, [userId]);

  useEffect(() => {
    if (authLoading || permissionsLoading) return;
    if (!isAuthenticated || !userId) {
      openBranch(null);
      setBranches(null);
      setBranchId(null);
      return;
    }
    void reload();
  }, [authLoading, permissionsLoading, isAuthenticated, userId, reload]);

  const switchTo = useCallback(
    (id: number) => {
      if (id === branchId) return;
      openBranch(id);
      if (userId) store(userId, id);
      setBranchId(id);
    },
    [branchId, userId],
  );

  const branch = useMemo(() => branches?.find((b) => b.id === branchId) ?? null, [branches, branchId]);
  const value = useMemo<BranchState>(
    () => ({ ready: branches !== null, branch, branches: branches || [], canManage, error, switchTo, reload }),
    [branches, branch, canManage, error, switchTo, reload],
  );

  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
}

const box = "rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-600 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400";

/**
 * The page area: shown once the branch is known, and shown again from
 * scratch when the branch changes.
 */
export function BranchContent({ children }: { children: React.ReactNode }) {
  const state = useBranch();
  if (!state) return <>{children}</>;
  if (!state.ready) return <div className="h-64 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />;
  return (
    <React.Fragment key={state.branch?.id ?? "none"}>
      {state.error ? (
        <div className={`${box} mb-4`}>
          <p className="text-error-700 dark:text-error-400">{state.error}</p>
          <button type="button" className="mt-2 text-sm font-medium text-brand-500 hover:underline" onClick={() => void state.reload()}>Try again</button>
        </div>
      ) : !state.branch ? (
        <div className={`${box} mb-4`}>
          <p className="font-medium text-gray-800 dark:text-white/90">You are not assigned to a branch yet.</p>
          <p className="mt-1">Ask the admin to add you to a branch in Manage Roznamchas.</p>
        </div>
      ) : null}
      {children}
    </React.Fragment>
  );
}

/** The branch switch in the header. */
export function BranchSwitcher() {
  const state = useBranch();
  if (!state?.ready || !state.branch) return null;
  const { branch, branches, canManage, switchTo } = state;
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="hidden text-sm font-medium text-gray-500 sm:inline dark:text-gray-400">Branch</span>
      {branches.length > 1 ? (
        <select
          aria-label="Open branch"
          title={branch.name}
          className="h-10 w-full min-w-0 max-w-[15rem] truncate sm:w-auto sm:max-w-[26rem] xl:max-w-[32rem] rounded-lg border border-gray-300 bg-white px-3 pr-8 text-sm font-semibold text-gray-900 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
          value={branch.id}
          onChange={(e) => switchTo(Number(e.target.value))}
        >
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
              {!b.isActive ? " (closed)" : ""}
              {canManage && !b.isMember ? " · not assigned to you" : ""}
            </option>
          ))}
        </select>
      ) : (
        <span title={branch.name} className="max-w-[15rem] truncate sm:max-w-[26rem] xl:max-w-[32rem] rounded-lg bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">{branch.name}</span>
      )}
    </div>
  );
}
