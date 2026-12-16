"use client";

import { useState } from "react";
import { SERVICES, whatsappWith } from "./content";
import { WhatsAppIcon } from "./ui";

type Size = { width: string; height: string; qty: string };

const field = "h-11 w-full rounded-lg border border-gray-300 bg-white px-3.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-brand-400 focus:outline-none focus:ring-3 focus:ring-brand-500/15";
const label = "mb-1.5 block text-sm font-medium text-gray-700";

/** Builds a quotation request and opens it in WhatsApp; nothing is stored. */
export default function QuoteRequestForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [service, setService] = useState(SERVICES[0].title);
  const [sizes, setSizes] = useState<Size[]>([{ width: "", height: "", qty: "1" }]);
  const [notes, setNotes] = useState("");

  const setSize = (i: number, patch: Partial<Size>) => setSizes((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const sizeLines = sizes
      .filter((s) => s.width && s.height)
      .map((s, i) => `${i + 1}. ${s.width}" x ${s.height}" — Qty ${s.qty || 1}`);
    const message = [
      "Assalam o Alaikum, I would like a quotation.",
      `Name: ${name}`,
      phone && `Phone: ${phone}`,
      `Work: ${service}`,
      sizeLines.length ? `Sizes (inches):\n${sizeLines.join("\n")}` : "",
      notes && `Notes: ${notes}`,
    ].filter(Boolean).join("\n");
    window.open(whatsappWith(message), "_blank", "noopener,noreferrer");
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-gray-200 bg-white p-6 shadow-theme-sm sm:p-8">
      <h2 className="text-xl font-semibold text-gray-900">Request a quotation</h2>
      <p className="mt-1 text-sm text-gray-500">Fill in your details and sizes. The message opens in WhatsApp, ready to send.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="q-name">Your name</label>
          <input id="q-name" required className={field} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className={label} htmlFor="q-phone">Phone (optional)</label>
          <input id="q-phone" type="tel" className={field} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03xx-xxxxxxx" />
        </div>
        <div className="sm:col-span-2">
          <label className={label} htmlFor="q-service">Type of work</label>
          <select id="q-service" className={field} value={service} onChange={(e) => setService(e.target.value)}>
            {SERVICES.map((s) => <option key={s.key}>{s.title}</option>)}
            <option>Other</option>
          </select>
        </div>
      </div>

      <div className="mt-6">
        <p className={label}>Sizes in inches</p>
        <div className="space-y-2">
          {sizes.map((s, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_72px_36px] items-center gap-2">
              <input aria-label={`Width ${i + 1}`} inputMode="decimal" className={field} placeholder="Width" value={s.width} onChange={(e) => setSize(i, { width: e.target.value })} />
              <input aria-label={`Height ${i + 1}`} inputMode="decimal" className={field} placeholder="Height" value={s.height} onChange={(e) => setSize(i, { height: e.target.value })} />
              <input aria-label={`Quantity ${i + 1}`} inputMode="numeric" className={field} placeholder="Qty" value={s.qty} onChange={(e) => setSize(i, { qty: e.target.value })} />
              <button
                type="button"
                onClick={() => setSizes((all) => all.filter((_, j) => j !== i))}
                disabled={sizes.length === 1}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:invisible"
                aria-label={`Remove size ${i + 1}`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setSizes((all) => [...all, { width: "", height: "", qty: "1" }])} className="mt-3 text-sm font-semibold text-brand-500 hover:text-brand-600">
          + Add another size
        </button>
      </div>

      <div className="mt-6">
        <label className={label} htmlFor="q-notes">Notes (optional)</label>
        <textarea id="q-notes" rows={3} className={`${field} h-auto py-2.5`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Colour, glass type, location…" />
      </div>

      <button type="submit" className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1FAF38] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#189a30]">
        <WhatsAppIcon /> Send on WhatsApp
      </button>
    </form>
  );
}
