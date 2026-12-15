"use client";

import { useEffect, useState } from "react";
import PageHeader from "@/components/common/PageHeader";
import Button from "@/components/ui/button/Button";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import {
  aluminiumApi, AluminiumCompany, AluminiumCompanyItem, AluminiumWindowType, GLASS_COLORS, GLASS_GAUGES, ProfileRole, QuotationSettings,
} from "@/lib/api/aluminium";
import { PROFILE_LABELS } from "./WindowDesignFields";

const emptySettings = (): QuotationSettings => ({
  aluminiumColor: "", colorCode: "", aluminiumGauge: "", glassColor: "", glassGauge: "", glass2Color: "", glass2Gauge: "",
  pricingSize: "ACTUAL", profiles: {},
});
// Outer Top also fills Left and Right, matching the quotation form.
const PROFILE_ROLES: ProfileRole[] = ["outerBottom", "outerTop", "palaTop", "palaLeft", "palaRight", "palaBottom", "divider", "jaliTop", "jaliSide"];
const selectClass = "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 text-sm text-gray-800 focus:border-brand-300 focus:outline-hidden dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const errorMessage = (error: unknown) => {
  const value = (error as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(value) ? value.join(", ") : value || "Unable to complete this action. Please try again.";
};

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/5">
    <div><h2 className="text-lg font-semibold text-brand-500">{title}</h2>{note && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{note}</p>}</div>
    <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">{children}</div>
  </section>;
}

function OptionSelect({ label, value, options, placeholder, onChange, disabled }: { label: string; value: string; options: string[]; placeholder: string; onChange: (value: string) => void; disabled?: boolean }) {
  // Keep a previously saved value visible even if it is not in the list.
  const list = value && !options.includes(value) ? [value, ...options] : options;
  return <div><Label>{label}</Label><select className={selectClass} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
    <option value="">{placeholder}</option>{list.map((option) => <option key={option} value={option}>{option}</option>)}
  </select></div>;
}

export default function QuotationSettingsPageContent() {
  const [settings, setSettings] = useState<QuotationSettings>(emptySettings());
  const [companies, setCompanies] = useState<AluminiumCompany[]>([]);
  const [windowTypes, setWindowTypes] = useState<AluminiumWindowType[]>([]);
  const [items, setItems] = useState<AluminiumCompanyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    Promise.all([aluminiumApi.getQuotationSettings(), aluminiumApi.getCompanies(), aluminiumApi.getWindowTypes()])
      .then(([current, companyRes, typeRes]) => {
        setSettings({ ...emptySettings(), ...current });
        setCompanies(companyRes?.data || companyRes || []);
        setWindowTypes(typeRes?.data || typeRes || []);
      })
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    setItems([]);
    if (!settings.companyId) return;
    setItemsLoading(true);
    aluminiumApi.getCompanyItems(settings.companyId)
      .then((res) => { if (active) setItems(res?.data || res || []); })
      .catch(() => { if (active) setError("Unable to load company profiles."); })
      .finally(() => { if (active) setItemsLoading(false); });
    return () => { active = false; };
  }, [settings.companyId]);

  const change = (next: Partial<QuotationSettings>) => { setSettings((current) => ({ ...current, ...next })); setSaved(false); };
  const colors = [...new Set(items.map((item) => item.type))];
  const gauges = [...new Set(items.filter((item) => !settings.aluminiumColor || item.type === settings.aluminiumColor).map((item) => item.thickness))];
  const profiles = items.filter((item) => item.type === settings.aluminiumColor && item.thickness === settings.aluminiumGauge)
    .sort((a, b) => a.profileName.localeCompare(b.profileName, undefined, { numeric: true }));

  const setProfile = (role: ProfileRole, id?: number) => change({ profiles: role === "outerTop"
    ? { ...settings.profiles, outerTop: id, outerLeft: id, outerRight: id }
    : { ...settings.profiles, [role]: id } });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true); setError(""); setSaved(false);
    try {
      // Drop empty profile slots so the backend only validates real choices.
      const cleanProfiles = Object.fromEntries(Object.entries(settings.profiles).filter(([, id]) => id)) as QuotationSettings["profiles"];
      const result = await aluminiumApi.saveQuotationSettings({ ...settings, profiles: cleanProfiles,
        companyId: settings.companyId || undefined, windowTypeId: settings.windowTypeId || undefined });
      setSettings({ ...emptySettings(), ...result });
      setSaved(true);
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  };

  return <div>
    <PageHeader title="Quotation Settings" subtitle="Set the materials and profiles you usually use. Every new quotation starts with them, so staff only enter width, height and quantity. Cutting plus/minus is set per window type in Aluminium Setup → Window Types."
      breadcrumbs={[{ label: "Aluminium Setup" }, { label: "Quotation Settings" }]} />
    {loading ? <p className="text-sm text-gray-500">Loading settings...</p> :
    <form onSubmit={save} className="space-y-6">
      <fieldset disabled={busy} className="space-y-6">
        <Section title="Aluminium & Glass">
          <div><Label>Aluminium company</Label><select className={selectClass} value={settings.companyId || ""} onChange={(event) => change({ companyId: Number(event.target.value) || undefined, aluminiumColor: "", aluminiumGauge: "", profiles: {} })}>
            <option value="">Select company</option>{companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
          </select></div>
          <OptionSelect label="Aluminium color" value={settings.aluminiumColor} options={colors} disabled={!settings.companyId || itemsLoading}
            placeholder={itemsLoading ? "Loading..." : "Select colour / finish"} onChange={(aluminiumColor) => change({ aluminiumColor, aluminiumGauge: "", profiles: {} })} />
          <div><Label>Color code</Label><Input value={settings.colorCode} placeholder="e.g. LH23" onChange={(event) => change({ colorCode: event.target.value })} /></div>
          <OptionSelect label="Aluminium gauge" value={settings.aluminiumGauge} options={gauges} disabled={!settings.aluminiumColor}
            placeholder="Select gauge" onChange={(aluminiumGauge) => change({ aluminiumGauge, profiles: {} })} />
          <OptionSelect label="Glass color" value={settings.glassColor} options={GLASS_COLORS} placeholder="Select glass colour" onChange={(glassColor) => change({ glassColor })} />
          <OptionSelect label="Glass gauge" value={settings.glassGauge} options={GLASS_GAUGES} placeholder="Select glass gauge" onChange={(glassGauge) => change({ glassGauge })} />
          <OptionSelect label="Glass 2 color" value={settings.glass2Color} options={GLASS_COLORS} placeholder="None" onChange={(glass2Color) => change({ glass2Color })} />
          <OptionSelect label="Glass 2 gauge" value={settings.glass2Gauge} options={GLASS_GAUGES} placeholder="None" onChange={(glass2Gauge) => change({ glass2Gauge })} />
          <div><Label>Default window / door type</Label><select className={selectClass} value={settings.windowTypeId || ""} onChange={(event) => change({ windowTypeId: Number(event.target.value) || undefined })}>
            <option value="">No default</option>{windowTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
          </select></div>
          <div><Label>Charge by size</Label><select className={selectClass} value={settings.pricingSize} onChange={(event) => change({ pricingSize: event.target.value as QuotationSettings["pricingSize"] })}>
            <option value="ACTUAL">Actual size (entered dimensions)</option><option value="STANDARD">Standard size (calculated cut lengths)</option>
          </select></div>
        </Section>

        <Section title="Default Profiles" note={settings.aluminiumColor && settings.aluminiumGauge ? "These profiles are selected automatically on new quotations." : "Select company, colour and gauge above to choose default profiles."}>
          {PROFILE_ROLES.map((role) => {
            const label = role === "outerTop" ? "Outer Top / Left / Right" : PROFILE_LABELS[role];
            return <div key={role}><Label>{label}</Label><select className={selectClass} disabled={!profiles.length} value={settings.profiles[role] || ""} onChange={(event) => setProfile(role, Number(event.target.value) || undefined)}>
              <option value="">No default</option>{profiles.map((item) => <option key={item.id} value={item.id}>{item.profileName} — Rs. {item.amount}/ft</option>)}
            </select></div>;
          })}
        </Section>

      </fieldset>

      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {saved && <p role="status" className="text-sm text-green-600">Settings saved. New quotations will use these values.</p>}
      <div className="flex justify-end"><Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save Settings"}</Button></div>
    </form>}
  </div>;
}
