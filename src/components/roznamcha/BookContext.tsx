"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePermissions } from "@/context/PermissionsContext";
import { roznamchaApi, errorText, setOpenRoznamcha, type RoznamchaBook } from "@/lib/api/roznamcha";

/**
 * Several Roznamchas: which one is open. Every Roznamcha page sits inside
 * this (app/admin/roznamcha/layout.tsx). The page is only shown once the
 * Roznamcha is known, and switching shows the page again from scratch, so
 * nothing from the previous Roznamcha stays on screen.
 */

interface BookState {
  book: RoznamchaBook | null;
  books: RoznamchaBook[];
  canManage: boolean;
  switchTo: (id: number) => void;
  reload: () => Promise<void>;
}

const BookContext = createContext<BookState | null>(null);

/** The open Roznamcha (null outside the Roznamcha pages). */
export function useRoznamchaBook() {
  return useContext(BookContext);
}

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

/** The Roznamcha to open: the last one used if still allowed, else the main one. */
function pick(books: RoznamchaBook[], stored: number | null) {
  const remembered = books.find((b) => b.id === stored);
  if (remembered) return remembered;
  const open = books.filter((b) => b.isActive);
  return open.find((b) => b.isDefault && b.isMember) || open.find((b) => b.isMember) || open.find((b) => b.isDefault) || open[0] || books[0] || null;
}

const box = "rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-600 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400";

export default function RoznamchaBookLayout({ children }: { children: React.ReactNode }) {
  const { hasPermission, isLoading, profile } = usePermissions();
  const pathname = usePathname();
  const router = useRouter();
  const canView = hasPermission("roznamcha.view");
  const managePage = pathname.startsWith("/admin/roznamcha/manage");
  const userId = profile?.id ?? 0;

  const [books, setBooks] = useState<RoznamchaBook[] | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [bookId, setBookId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setError("");
    try {
      const result = await roznamchaApi.myBooks();
      const chosen = pick(result.books, userId ? readStored(userId) : null);
      // Set before the page shows, so its first requests already go to this Roznamcha.
      setOpenRoznamcha(chosen?.id ?? null);
      if (chosen && userId) store(userId, chosen.id);
      setCanManage(result.canManage);
      setBooks(result.books);
      setBookId(chosen?.id ?? null);
    } catch (e) {
      setOpenRoznamcha(null);
      setError(errorText(e, "Could not load your Roznamchas"));
    }
  }, [userId]);

  useEffect(() => {
    if (!isLoading && canView) void reload();
  }, [isLoading, canView, reload]);

  // Leaving the Roznamcha pages (or signing out) forgets the open Roznamcha.
  useEffect(() => () => setOpenRoznamcha(null), []);

  const switchTo = useCallback(
    (id: number) => {
      if (id === bookId) return;
      setOpenRoznamcha(id);
      if (userId) store(userId, id);
      setBookId(id);
      // A party or filter in the address belongs to the Roznamcha just left.
      if (typeof window !== "undefined" && window.location.search) router.replace(pathname);
    },
    [bookId, userId, router, pathname],
  );

  const book = useMemo(() => books?.find((b) => b.id === bookId) ?? null, [books, bookId]);
  const value = useMemo<BookState>(() => ({ book, books: books || [], canManage, switchTo, reload }), [book, books, canManage, switchTo, reload]);

  if (isLoading) return <div className="h-64 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />;
  // No Roznamcha permission: the page's own gate explains.
  if (!canView) return <>{children}</>;
  if (error) {
    return (
      <div className={box}>
        <p className="mb-3 text-error-700 dark:text-error-400">{error}</p>
        <button type="button" className="text-sm font-medium text-brand-500 hover:underline" onClick={() => void reload()}>Try again</button>
      </div>
    );
  }
  if (!books) return <div className="h-64 animate-pulse rounded-2xl bg-gray-100 dark:bg-white/5" />;

  return (
    <BookContext.Provider value={value}>
      {!managePage && (book ? <BookBar /> : null)}
      {book || managePage ? (
        <React.Fragment key={managePage ? "manage" : book!.id}>{children}</React.Fragment>
      ) : (
        <div className={box}>
          <p className="font-medium text-gray-800 dark:text-white/90">You are not assigned to any Roznamcha yet.</p>
          <p className="mt-1">Ask the admin to add you to a Roznamcha.</p>
        </div>
      )}
    </BookContext.Provider>
  );
}

/** Which Roznamcha is open, and the switch between them. */
function BookBar() {
  const state = useRoznamchaBook()!;
  const { book, books, canManage, switchTo } = state;
  if (!book) return null;
  const several = books.length > 1;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-brand-100 bg-brand-50/60 px-4 py-2.5 dark:border-brand-500/30 dark:bg-brand-500/10">
      <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Roznamcha</span>
      {several ? (
        <select
          aria-label="Open Roznamcha"
          className="h-9 rounded-lg border border-gray-300 bg-white px-3 pr-8 text-sm font-semibold text-gray-900 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
          value={book.id}
          onChange={(e) => switchTo(Number(e.target.value))}
        >
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
              {!b.isActive ? " (closed)" : ""}
              {canManage && !b.isMember ? " · not assigned to you" : ""}
            </option>
          ))}
        </select>
      ) : (
        <span className="text-sm font-semibold text-gray-900 dark:text-white">{book.name}</span>
      )}
      {!book.isActive && (
        <span className="rounded-full bg-gray-200 px-2.5 py-0.5 text-xs font-medium text-gray-700 dark:bg-white/10 dark:text-gray-300">Closed: view only</span>
      )}
      {book.description && <span className="hidden text-xs text-gray-500 md:inline dark:text-gray-400">{book.description}</span>}
      {canManage && (
        <Link href="/admin/roznamcha/manage" className="ml-auto text-sm font-medium text-brand-500 hover:underline dark:text-brand-400">
          Manage Roznamchas
        </Link>
      )}
    </div>
  );
}
