"use client";

import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/ui/button/Button";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { Modal } from "@/components/ui/modal";
import { usePermissions } from "@/context/PermissionsContext";
import { glassRatesApi, GlassRate } from "@/lib/api/glassRates";
import { GLASS_TYPES, buildCatalog, cleanNumber, itemNameFor, toNumber } from "@/lib/glass/lines";

function errorMessage(error: unknown) {
  const message = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(message) ? message.join(", ") : message || "Unable to complete this action. Please try again.";
}

const TYPE_LABEL: Record<string, string> = { CLEAR: "Clear", COLORED: "Colored", MIRROR: "Mirror" };
const field =
  "h-9 w-28 rounded-md border border-gray-300 bg-transparent px-2 text-right text-sm tabular-nums text-gray-900 focus:border-brand-300 focus:outline-hidden focus:ring-2 focus:ring-brand-500/10 disabled:bg-gray-50 dark:border-gray-700 dark:text-white/90 dark:disabled:bg-white/5";
const select =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-sm text-gray-900 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

type Draft = { rate: string; polishRate: string };
type Editor = { id: number | null; glassType: string; thickness: string; shade: string; rate: string; polishRate: string };

const asText = (value: number) => (Number(value) ? String(value) : "");

/**
 * Glass Rates: the rate and the polish rate per sq ft of every glass. Bills
 * and estimates fill the rate in from this list when the glass is chosen.
 */
export default function GlassRatesContent() {
  const { hasPermission } = usePermissions();
  const canManage = hasPermission("glassRate.manage");
  const [rates, setRates] = useState<GlassRate[]>([]);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [editorError, setEditorError] = useState("");

  const load = async () => {
    const list = await glassRatesApi.list();
    setRates(Array.isArray(list) ? list : []);
    setDrafts({});
  };

  useEffect(() => {
    load().catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
  }, []);

  const catalog = useMemo(() => buildCatalog(rates), [rates]);
  const shown = rates.filter((r) => (typeFilter === "ALL" || r.glassType === typeFilter) && (!search.trim() || `${r.thickness}mm ${r.shade}`.toLowerCase().includes(search.trim().toLowerCase())));
  const changed = Object.entries(drafts).filter(([id, d]) => {
    const rate = rates.find((r) => r.id === Number(id));
    return rate && (toNumber(d.rate) !== rate.rate || toNumber(d.polishRate) !== rate.polishRate);
  });
  const missingStandard = useMemo(() => {
    const have = new Set(rates.map((r) => `${r.glassType}|${r.thickness}|${r.shade}`));
    let missing = 0;
    for (const type of GLASS_TYPES) {
      const base = buildCatalog([]);
      for (const mm of base.thicknessFor(type)) for (const shade of base.shadesFor(type)) if (!have.has(`${type}|${mm}|${shade}`)) missing += 1;
    }
    return missing;
  }, [rates]);

  const draftOf = (rate: GlassRate): Draft => drafts[rate.id] ?? { rate: asText(rate.rate), polishRate: asText(rate.polishRate) };
  const setDraft = (rate: GlassRate, patch: Partial<Draft>) => setDrafts((prev) => ({ ...prev, [rate.id]: { ...draftOf(rate), ...patch } }));

  const flash = (text: string) => {
    setNotice(text);
    setTimeout(() => setNotice(""), 3000);
  };

  const saveChanged = async () => {
    if (!changed.length || busy) return;
    setBusy(true);
    setError("");
    try {
      for (const [id, d] of changed) {
        await glassRatesApi.update(Number(id), { rate: toNumber(d.rate), polishRate: toNumber(d.polishRate) });
      }
      await load();
      flash(`${changed.length} rate${changed.length === 1 ? "" : "s"} saved.`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const fillStandard = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await glassRatesApi.fillStandard();
      setRates(result.rates || []);
      setDrafts({});
      flash(result.added ? `${result.added} glasses added. Enter their rates and press Save changes.` : "All standard glasses are already in the list.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (rate: GlassRate) => {
    if (busy || !window.confirm(`Remove ${itemNameFor(rate.thickness, rate.glassType, rate.shade)} from the rate list? Bills already made keep their rates.`)) return;
    setBusy(true);
    setError("");
    try {
      await glassRatesApi.remove(rate.id);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const openEditor = (rate?: GlassRate) => {
    setEditorError("");
    setEditor(
      rate
        ? { id: rate.id, glassType: rate.glassType, thickness: rate.thickness, shade: rate.shade, rate: asText(rate.rate), polishRate: asText(rate.polishRate) }
        : { id: null, glassType: "CLEAR", thickness: "", shade: "CLEAR", rate: "", polishRate: "" },
    );
  };

  const saveEditor = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editor || busy) return;
    if (!editor.thickness) {
      setEditorError("Enter the thickness in mm.");
      return;
    }
    setBusy(true);
    setEditorError("");
    const data = {
      glassType: editor.glassType,
      thickness: editor.thickness,
      shade: editor.glassType === "CLEAR" ? "CLEAR" : editor.shade.trim(),
      rate: toNumber(editor.rate),
      polishRate: toNumber(editor.polishRate),
    };
    try {
      if (editor.id) await glassRatesApi.update(editor.id, data);
      else await glassRatesApi.create(data);
      setEditor(null);
      await load();
      flash(editor.id ? "Glass saved." : "Glass added.");
    } catch (e) {
      setEditorError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const groups = GLASS_TYPES.map((type) => ({ type, rows: shown.filter((r) => r.glassType === type) })).filter((g) => g.rows.length);

  return (
    <div>
      <PageHeader
        title="Glass Rates"
        subtitle="Rate per sq ft for each glass, and its polish rate per sq ft. New bills and estimates fill the rate in when the glass is chosen; tick Polish on a line to add polish."
        breadcrumbs={[{ label: "Dashboard", href: "/admin/dashboard" }, { label: "Glass Rates" }]}
        action={canManage ? <Button onClick={() => openEditor()}>+ Add Glass</Button> : undefined}
      />

      {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-600 dark:bg-red-500/10">{error}</p>}
      {notice && <p role="status" className="mb-5 rounded-xl bg-brand-50 p-4 text-sm text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">{notice}</p>}
      {!canManage && !loading && (
        <p className="mb-5 rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-600 dark:border-gray-800 dark:bg-white/5 dark:text-gray-400">
          You can see the rates. To change them, ask the admin to turn on &quot;glassRate.manage&quot; for your role.
        </p>
      )}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/5">
        <div className="flex flex-wrap items-center gap-2">
          {["ALL", ...GLASS_TYPES].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${typeFilter === type ? "bg-brand-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-white/10 dark:text-gray-300"}`}
            >
              {type === "ALL" ? "All" : TYPE_LABEL[type]}
            </button>
          ))}
          <input
            aria-label="Search glass"
            placeholder="Search e.g. 8mm or green"
            className="h-9 w-56 rounded-lg border border-gray-300 bg-transparent px-3 text-sm dark:border-gray-700 dark:text-white"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            {missingStandard > 0 && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void fillStandard()}>
                Fill standard list ({missingStandard})
              </Button>
            )}
            <Button size="sm" disabled={busy || !changed.length} onClick={() => void saveChanged()}>
              {busy && changed.length ? "Saving..." : changed.length ? `Save changes (${changed.length})` : "Save changes"}
            </Button>
          </div>
        )}
      </div>

      {loading ? (
        <p role="status" className="p-6 text-gray-500">Loading glass rates...</p>
      ) : rates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 p-12 text-center dark:border-gray-700">
          <h2 className="text-lg font-semibold dark:text-white">No glass rates yet</h2>
          <p className="mb-5 mt-2 text-sm text-gray-500">Add the glasses you sell with their rate per sq ft, or start from the standard list (Clear, Colored and Mirror in every thickness) and fill in the rates.</p>
          {canManage && (
            <div className="flex justify-center gap-3">
              <Button variant="outline" disabled={busy} onClick={() => void fillStandard()}>Fill standard list</Button>
              <Button onClick={() => openEditor()}>Add Glass</Button>
            </div>
          )}
        </div>
      ) : groups.length === 0 ? (
        <p className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500 dark:border-gray-800 dark:bg-white/5">No glass matches this search.</p>
      ) : (
        <div className="space-y-6">
          {groups.map((group) => (
            <section key={group.type} className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/5">
              <h2 className="border-b border-gray-200 bg-gray-50 px-5 py-3 text-sm font-semibold uppercase tracking-wider text-gray-700 dark:border-gray-800 dark:bg-white/5 dark:text-gray-200">
                {TYPE_LABEL[group.type]} glass · {group.rows.length}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="text-xs uppercase text-gray-500 dark:text-gray-400">
                    <tr className="border-b border-gray-100 dark:border-gray-800">
                      <th className="px-5 py-2 text-left">Glass</th>
                      <th className="px-3 py-2 text-left">Thickness</th>
                      <th className="px-3 py-2 text-left">Colour</th>
                      <th className="px-3 py-2 text-right">Rate / sq ft</th>
                      <th className="px-3 py-2 text-right">Polish / sq ft</th>
                      <th className="px-5 py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.rows.map((rate) => {
                      const d = draftOf(rate);
                      const dirty = toNumber(d.rate) !== rate.rate || toNumber(d.polishRate) !== rate.polishRate;
                      return (
                        <tr key={rate.id} className={`border-b border-gray-100 last:border-0 dark:border-gray-800 ${dirty ? "bg-brand-50/60 dark:bg-brand-500/5" : ""}`}>
                          <td className="px-5 py-2 font-semibold text-gray-900 dark:text-white">{itemNameFor(rate.thickness, rate.glassType, rate.shade)}</td>
                          <td className="px-3 py-2 text-gray-600 dark:text-gray-300">{rate.thickness} mm</td>
                          <td className="px-3 py-2 text-gray-600 dark:text-gray-300">{rate.shade}</td>
                          <td className="px-3 py-2 text-right">
                            <input inputMode="decimal" placeholder="0" aria-label={`Rate for ${rate.thickness}mm ${rate.shade}`} className={field} disabled={!canManage} value={d.rate} onChange={(e) => setDraft(rate, { rate: cleanNumber(e.target.value) })} onKeyDown={(e) => { if (e.key === "Enter") void saveChanged(); }} />
                          </td>
                          <td className="px-3 py-2 text-right">
                            <input inputMode="decimal" placeholder="0" aria-label={`Polish rate for ${rate.thickness}mm ${rate.shade}`} className={field} disabled={!canManage} value={d.polishRate} onChange={(e) => setDraft(rate, { polishRate: cleanNumber(e.target.value) })} onKeyDown={(e) => { if (e.key === "Enter") void saveChanged(); }} />
                          </td>
                          <td className="px-5 py-2 text-right">
                            {canManage && (
                              <div className="flex justify-end gap-4">
                                <button type="button" disabled={busy} className="text-sm font-medium text-brand-500 hover:text-brand-600 disabled:opacity-50" onClick={() => openEditor(rate)}>Edit</button>
                                <button type="button" disabled={busy} className="text-sm font-medium text-red-600 disabled:opacity-50" onClick={() => void remove(rate)}>Delete</button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}

      <Modal isOpen={Boolean(editor)} onClose={() => { if (!busy) setEditor(null); }} className="m-4 max-w-[560px]">
        {editor && (
          <div className="rounded-3xl bg-white p-6 dark:bg-gray-900 sm:p-8">
            <h2 className="mb-2 pr-10 text-xl font-semibold dark:text-white">{editor.id ? "Edit Glass" : "Add Glass"}</h2>
            <p className="mb-6 text-sm text-gray-500">Rates are per sq ft. Polish is added only on lines ticked Polish.</p>
            <form onSubmit={(e) => void saveEditor(e)} className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="glass-type">Type</Label>
                  <select
                    id="glass-type"
                    className={select}
                    value={editor.glassType}
                    onChange={(e) => setEditor({ ...editor, glassType: e.target.value, shade: e.target.value === "CLEAR" ? "CLEAR" : e.target.value === "MIRROR" ? "MIRROR" : "" })}
                  >
                    {GLASS_TYPES.map((type) => <option key={type} value={type}>{TYPE_LABEL[type]}</option>)}
                  </select>
                </div>
                <div>
                  <Label htmlFor="glass-thickness">Thickness (mm)</Label>
                  <Input id="glass-thickness" placeholder="e.g. 5" value={editor.thickness} onChange={(e) => setEditor({ ...editor, thickness: cleanNumber(e.target.value) })} />
                </div>
              </div>
              <div>
                <Label htmlFor="glass-shade">Colour</Label>
                <Input
                  id="glass-shade"
                  list="glass-shade-options"
                  placeholder={editor.glassType === "COLORED" ? "e.g. GREEN REFLECTIVE" : ""}
                  disabled={editor.glassType === "CLEAR"}
                  value={editor.glassType === "CLEAR" ? "CLEAR" : editor.shade}
                  onChange={(e) => setEditor({ ...editor, shade: e.target.value.toUpperCase() })}
                />
                <datalist id="glass-shade-options">
                  {catalog.shadesFor(editor.glassType).map((shade) => <option key={shade} value={shade} />)}
                </datalist>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="glass-rate">Rate per sq ft (Rs.)</Label>
                  <Input id="glass-rate" placeholder="0" value={editor.rate} onChange={(e) => setEditor({ ...editor, rate: cleanNumber(e.target.value) })} />
                </div>
                <div>
                  <Label htmlFor="glass-polish">Polish per sq ft (Rs.)</Label>
                  <Input id="glass-polish" placeholder="0" value={editor.polishRate} onChange={(e) => setEditor({ ...editor, polishRate: cleanNumber(e.target.value) })} />
                </div>
              </div>
              {editorError && <p role="alert" className="text-sm text-red-600">{editorError}</p>}
              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" disabled={busy} onClick={() => setEditor(null)}>Cancel</Button>
                <Button type="submit" disabled={busy}>{busy ? "Saving..." : editor.id ? "Save Glass" : "Add Glass"}</Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
