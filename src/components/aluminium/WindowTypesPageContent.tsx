"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/ui/button/Button";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import { aluminiumApi, AluminiumWindowType } from "@/lib/api/aluminium";
import WindowCalculationEditor, { emptyCalculationConfig } from './WindowCalculationEditor';

function errorMessage(error: unknown) {
  const message = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(message) ? message.join(", ") : message || "Unable to complete this action. Please try again.";
}

export default function WindowTypesPageContent() {
  const [types, setTypes] = useState<AluminiumWindowType[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [calculationConfig, setCalculationConfig] = useState(emptyCalculationConfig());
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadTypes = async () => {
    const response = await aluminiumApi.getWindowTypes();
    setTypes(response?.data || response || []);
  };

  useEffect(() => {
    loadTypes().catch((error: unknown) => setError(errorMessage(error))).finally(() => setLoading(false));
  }, []);

  const reset = () => { setName(""); setDescription(""); setEditingId(null); setCalculationConfig(emptyCalculationConfig()); };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true); setError("");
    try {
      const data = { name: name.trim(), description: description.trim(), ...(calculationConfig.rules.length || calculationConfig.standardBarInches > 0 ? { calculationConfig } : {}) };
      if (editingId) await aluminiumApi.updateWindowType(editingId, data);
      else await aluminiumApi.createWindowType(data);
      reset();
      await loadTypes();
    } catch (error) { setError(errorMessage(error)); }
    finally { setBusy(false); }
  };

  const remove = async (type: AluminiumWindowType) => {
    if (!window.confirm(`Delete window type "${type.name}"?`) || busy) return;
    setBusy(true); setError("");
    try {
      await aluminiumApi.deleteWindowType(type.id);
      if (editingId === type.id) reset();
      await loadTypes();
    } catch (error) { setError(errorMessage(error)); }
    finally { setBusy(false); }
  };

  return <div>
    <PageHeader title="Window Types" subtitle="Manage the window and door types available in the aluminium material calculator."
      breadcrumbs={[{ label: "Dashboard", href: "/admin/dashboard" }, { label: "Aluminium", href: "/admin/aluminium" }, { label: "Window Types" }]} />
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-600">{error}</p>}
    <div className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-white/5">
      <h2 className="mb-4 text-lg font-semibold dark:text-white">{editingId ? "Edit Window Type" : "Add Window Type"}</h2>
      <form onSubmit={(event) => void save(event)} className="space-y-4">
        <fieldset disabled={busy} className="grid grid-cols-1 items-end gap-4 md:grid-cols-3">
        <div><Label>Name</Label><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Sliding Window" disabled={busy} /></div>
        <div><Label>Description (optional)</Label><Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe this type" disabled={busy} /></div>
        <div className="flex gap-2"><Button type="submit" disabled={busy || !name.trim()}>{busy ? "Saving..." : editingId ? "Save Changes" : "Add Window Type"}</Button>{editingId && <Button type="button" variant="outline" disabled={busy} onClick={reset}>Cancel</Button>}</div>
        </fieldset>
        <fieldset disabled={busy}><WindowCalculationEditor value={calculationConfig} onChange={setCalculationConfig} /></fieldset>
      </form>
    </div>
    <div className="mt-6 overflow-x-auto rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/5">
      <table className="w-full text-left text-sm"><thead className="bg-gray-50 text-gray-500 dark:bg-gray-900"><tr><th className="px-6 py-4">Window Type</th><th className="px-6 py-4">Description</th><th className="px-6 py-4 text-right">Actions</th></tr></thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {loading ? <tr><td colSpan={3} className="p-6 text-gray-500">Loading window types...</td></tr> : types.length === 0 ? <tr><td colSpan={3} className="p-6 text-gray-500">No window types yet. Add your first type above.</td></tr> : types.map((type) => <tr key={type.id}>
            <td className="px-6 py-4 font-medium dark:text-white">{type.name}</td><td className="px-6 py-4 text-gray-500">{type.description || "—"}</td>
            <td className="px-6 py-4"><div className="flex justify-end gap-4"><button disabled={busy} className="text-brand-500 disabled:opacity-50" onClick={() => { setEditingId(type.id); setName(type.name); setDescription(type.description || ""); setCalculationConfig(type.calculationConfig || emptyCalculationConfig()); setError(""); }}>Edit</button><button disabled={busy} className="text-red-600 disabled:opacity-50" onClick={() => void remove(type)}>Delete</button></div></td>
          </tr>)}
        </tbody>
      </table>
    </div>
  </div>;
}
