"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/ui/button/Button";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { Modal } from "@/components/ui/modal";
import { aluminiumApi, AluminiumWindowType } from "@/lib/api/aluminium";

function errorMessage(error: unknown) {
  const message = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(message) ? message.join(", ") : message || "Unable to complete this action. Please try again.";
}

export default function WindowTypesPageContent() {
  const [types, setTypes] = useState<AluminiumWindowType[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");

  const loadTypes = async () => {
    const response = await aluminiumApi.getWindowTypes();
    setTypes(response?.data || response || []);
  };
  useEffect(() => {
    loadTypes().catch((error: unknown) => setError(errorMessage(error))).finally(() => setLoading(false));
  }, []);

  const openEditor = (type?: AluminiumWindowType) => {
    setName(type?.name || ""); setDescription(type?.description || "");
    setEditingId(type?.id || null); setFormError(""); setModalOpen(true);
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true); setFormError("");
    try {
      const data = { name: name.trim(), description: description.trim() };
      if (editingId) await aluminiumApi.updateWindowType(editingId, data);
      else await aluminiumApi.createWindowType(data);
      setModalOpen(false);
      await loadTypes();
    } catch (error) { setFormError(errorMessage(error)); }
    finally { setBusy(false); }
  };
  const remove = async (type: AluminiumWindowType) => {
    if (!window.confirm('Delete window type "' + type.name + '" and its cutting rules?') || busy) return;
    setBusy(true); setError("");
    try { await aluminiumApi.deleteWindowType(type.id); await loadTypes(); }
    catch (error) { setError(errorMessage(error)); }
    finally { setBusy(false); }
  };

  return <div>
    <PageHeader title="Window Types" subtitle="Create a window type, then open it to configure its own shop cutting rules."
      breadcrumbs={[{ label: "Dashboard", href: "/admin/dashboard" }, { label: "Aluminium Setup" }, { label: "Window Types" }]}
      action={<Button onClick={() => openEditor()}>+ Add Window Type</Button>} />
    {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-600">{error}</p>}
    <div className="mb-6 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/5">
      <p className="font-medium dark:text-white">Each window type has its own rules</p>
      <p className="mt-1 text-sm text-gray-500">For example: add Sliding Window, click Manage Cutting Rules, and set the outer, pala and jali cuts. Quotations use the rules of the selected type.</p>
    </div>
    {loading ? <p role="status" className="p-6 text-gray-500">Loading window types...</p> : types.length === 0 ? <div className="rounded-2xl border border-dashed border-gray-300 p-12 text-center dark:border-gray-700">
      <h2 className="text-lg font-semibold dark:text-white">Add your first window type</h2>
      <p className="mb-5 mt-2 text-sm text-gray-500">Start with a name such as Sliding Window, Fixed Window or Door.</p>
      <Button onClick={() => openEditor()}>Add Window Type</Button>
    </div> : <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">{types.map((type) => {
      const rules = type.calculationConfig?.rules || [];
      const ruleCount = rules.length + [type.calculationConfig?.outerAdjustmentInches, type.calculationConfig?.palaHeightAdjustmentInches, type.calculationConfig?.palaWidthAdjustmentInches].filter((value) => value !== undefined).length;
      return <article key={type.id} className="flex flex-col rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-lg font-semibold text-brand-500 dark:bg-brand-500/10">{type.name.slice(0, 1).toUpperCase()}</span>
          <span className={ruleCount ? "rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700 dark:bg-green-500/10 dark:text-green-400" : "rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-400"}>{ruleCount ? "Rules configured" : "Setup needed"}</span>
        </div>
        <h2 className="text-xl font-semibold dark:text-white">{type.name}</h2>
        <p className="mt-2 min-h-10 text-sm text-gray-500">{type.description || "Set the cutting rules for this window type."}</p>
        <p className="mb-5 mt-4 text-sm text-gray-500">{ruleCount} cutting rules · {type.calculationConfig?.outerAdjustmentInches !== undefined ? 'Shared outer rule for all layouts' : String(new Set(rules.map((rule) => rule.drawing)).size) + ' drawing layouts'}</p>
        <Link href={"/admin/aluminium/window-types/" + type.id + "/rules"} className="mt-auto inline-flex justify-center rounded-xl bg-brand-500 px-4 py-3 text-sm font-medium text-white hover:bg-brand-600">Manage Cutting Rules</Link>
        <div className="mt-4 flex justify-between border-t border-gray-100 pt-4 text-sm dark:border-gray-800">
          <button disabled={busy} className="text-gray-600 hover:text-brand-500 disabled:opacity-50 dark:text-gray-300" onClick={() => openEditor(type)}>Edit Name / Description</button>
          <button disabled={busy} className="text-red-600 disabled:opacity-50" onClick={() => void remove(type)}>Delete</button>
        </div>
      </article>;
    })}</div>}
    <Modal isOpen={modalOpen} onClose={() => { if (!busy) setModalOpen(false); }} className="m-4 max-w-[620px]">
      <div className="rounded-3xl bg-white p-6 dark:bg-gray-900 sm:p-8">
        <h2 className="mb-2 pr-10 text-xl font-semibold dark:text-white">{editingId ? "Edit Window Type" : "Add Window Type"}</h2>
        <p className="mb-6 text-sm text-gray-500">Save the type here. Cutting rules are managed separately inside that type.</p>
        <form onSubmit={(event) => void save(event)} className="space-y-5">
          <div><Label htmlFor="window-type-name">Type Name</Label><Input id="window-type-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Sliding Window" disabled={busy} required /></div>
          <div><Label htmlFor="window-type-description">Description (optional)</Label><Input id="window-type-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe this type" disabled={busy} /></div>
          {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
          <div className="flex justify-end gap-3"><Button type="button" variant="outline" disabled={busy} onClick={() => setModalOpen(false)}>Cancel</Button><Button type="submit" disabled={busy || !name.trim()}>{busy ? "Saving..." : editingId ? "Save Changes" : "Create Window Type"}</Button></div>
        </form>
      </div>
    </Modal>
  </div>;
}
