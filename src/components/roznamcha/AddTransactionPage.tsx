"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import React, { useState } from "react";
import type { EntryKind, Movement } from "@/lib/api/roznamcha";
import EntryForm from "./EntryForm";
import { Card, KIND_LABEL, PageTitle, RoznamchaGate, RoznamchaTabs, linkButton, money, useToast } from "./shared";

export default function AddTransactionPage() {
  const params = useSearchParams();
  const toast = useToast();
  const kind = (["RECEIPT", "PAYMENT", "EXPENSE", "TRANSFER", "BILL"].includes(params.get("kind") || "") ? params.get("kind") : "RECEIPT") as EntryKind;
  const [saved, setSaved] = useState<Movement[]>([]);
  const [formKey, setFormKey] = useState(0);

  return (
    <RoznamchaGate need="roznamcha.create">
      <RoznamchaTabs />
      <PageTitle title="Add Transaction" subtitle="Every amount entered here goes into the Roznamcha, the party's ledger and the account balance at once." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <EntryForm
            key={formKey}
            initialKind={kind}
            onSaved={(entry, again) => {
              setSaved((list) => [entry, ...list].slice(0, 10));
              toast.show(`Saved ${entry.ref}`);
              if (!again) setFormKey((k) => k + 1);
            }}
          />
        </Card>
        <Card className="self-start" title="Saved just now" description={saved.length ? undefined : "Your entries will show here."}>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {saved.map((m) => (
              <li key={m.ref} className="py-2.5 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="font-medium text-gray-800 dark:text-gray-200">{KIND_LABEL[m.kind]}{m.partyName ? ` · ${m.partyName}` : m.categoryName ? ` · ${m.categoryName}` : ""}</span>
                  <span className="font-semibold">{money(m.amount)}</span>
                </div>
                <span className="font-mono text-xs text-gray-500">{m.ref}</span>
              </li>
            ))}
          </ul>
          {saved.length > 0 && <Link href="/admin/roznamcha" className={`${linkButton} mt-3 inline-block`}>See today&apos;s Roznamcha →</Link>}
        </Card>
      </div>
      {toast.node}
    </RoznamchaGate>
  );
}
