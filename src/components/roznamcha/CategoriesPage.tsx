"use client";

import React, { useCallback, useEffect, useState } from "react";
import { roznamchaApi, errorText, type Category } from "@/lib/api/roznamcha";
import { Card, ErrorBox, Field, PageTitle, RoznamchaGate, RoznamchaTabs, inputClass, linkButton, money, primaryButton, td, th, useCan, useToast } from "./shared";

export default function CategoriesPage() {
  const can = useCan();
  const toast = useToast();
  const [rows, setRows] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [isLabour, setIsLabour] = useState(false);
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await roznamchaApi.categories());
    } catch (e) {
      setError(errorText(e, "Could not load categories"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (work: () => Promise<unknown>, done: string) => {
    setError("");
    try {
      await work();
      toast.show(done);
      await load();
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    }
  };

  return (
    <RoznamchaGate>
      <RoznamchaTabs />
      <PageTitle title="Expense Categories" subtitle="Group the shop's spending. Add your own categories any time." />

      {can.update && (
        <Card title="Add a category" className="mb-6">
          <form
            className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end"
            onSubmit={async (e) => {
              e.preventDefault();
              if (name.trim().length < 2) return setError("Enter a category name");
              if (await run(() => roznamchaApi.createCategory({ name: name.trim(), isLabour }), "Category added")) {
                setName("");
                setIsLabour(false);
              }
            }}
          >
            <Field label="Name"><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Glass breakage" /></Field>
            <label className="inline-flex h-11 items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              <input type="checkbox" className="h-4 w-4 rounded border-gray-300" checked={isLabour} onChange={(e) => setIsLabour(e.target.checked)} />
              Labour (ask for the person&apos;s name)
            </label>
            <button type="submit" className={primaryButton}>Add</button>
          </form>
        </Card>
      )}

      <ErrorBox>{error}</ErrorBox>

      <Card padded={false} className={loading ? "opacity-60" : ""}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead className="border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-white/[0.02]">
              <tr>
                <th className={th}>Category</th>
                <th className={`${th} text-right`}>Expenses</th>
                <th className={`${th} text-right`}>Total spent</th>
                {can.update && <th className={`${th} text-right`}>Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {rows.map((c) => (
                <tr key={c.id} className={c.isActive ? "" : "opacity-60"}>
                  <td className={td}>
                    {editing?.id === c.id ? (
                      <form
                        className="flex gap-2"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (await run(() => roznamchaApi.updateCategory(c.id, { name: editing.name.trim() }), "Renamed")) setEditing(null);
                        }}
                      >
                        <input className={inputClass} value={editing.name} onChange={(e) => setEditing({ id: c.id, name: e.target.value })} autoFocus />
                        <button type="submit" className={primaryButton}>Save</button>
                        <button type="button" className={linkButton} onClick={() => setEditing(null)}>Cancel</button>
                      </form>
                    ) : (
                      <>
                        <span className="font-medium">{c.name}</span>
                        {c.isLabour && <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">Labour · asks for a name</span>}
                        {!c.isActive && <span className="ml-2 text-xs text-gray-500">Hidden</span>}
                      </>
                    )}
                  </td>
                  <td className={`${td} text-right`}>{c.entryCount}</td>
                  <td className={`${td} text-right font-medium`}>{money(c.total)}</td>
                  {can.update && (
                    <td className={`${td} text-right`}>
                      <div className="flex justify-end gap-3">
                        <button type="button" className={linkButton} onClick={() => setEditing({ id: c.id, name: c.name })}>Rename</button>
                        <button type="button" className={linkButton} onClick={() => void run(() => roznamchaApi.updateCategory(c.id, { isLabour: !c.isLabour }), c.isLabour ? "No longer asks for a name" : "Now asks for the labour person")}>
                          {c.isLabour ? "Not labour" : "Mark labour"}
                        </button>
                        <button type="button" className={linkButton} onClick={() => void run(() => roznamchaApi.updateCategory(c.id, { isActive: !c.isActive }), c.isActive ? "Hidden from the expense form" : "Shown again")}>
                          {c.isActive ? "Hide" : "Show"}
                        </button>
                        {c.entryCount === 0 && (
                          <button type="button" className="text-sm font-medium text-error-600 hover:underline" onClick={() => { if (window.confirm(`Delete "${c.name}"?`)) void run(() => roznamchaApi.deleteCategory(c.id), "Deleted"); }}>
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="mt-3 text-xs text-gray-500">A category that has expenses can&apos;t be deleted; hide it instead. Its past expenses stay in the reports.</p>
      {toast.node}
    </RoznamchaGate>
  );
}
