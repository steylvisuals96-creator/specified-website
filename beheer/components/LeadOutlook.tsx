"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { leadDatum } from "@/lib/leads";
import { RICHTINGEN } from "@/lib/lead-dossier";
import type { OutlookBericht } from "@/lib/outlook-bericht";

type OutlookResultaat = { berichten: OutlookBericht[]; meer: boolean; mislukt: number; mailboxen: number };

export default function LeadOutlook({ id }: { id: string }) {
  const [poging, setPoging] = useState(0);
  const [staat, setStaat] = useState<OutlookResultaat | "fout" | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/leads/${id}/outlook`, { signal: controller.signal, cache: "no-store" })
      .then(async (antwoord) => {
        if (!antwoord.ok) throw new Error("Outlook onbereikbaar");
        const data = await antwoord.json() as OutlookResultaat;
        if (!controller.signal.aborted) setStaat(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setStaat("fout");
      });
    return () => controller.abort();
  }, [id, poging]);

  const herlaad = () => {
    setStaat(null);
    setPoging((aantal) => aantal + 1);
  };

  if (staat === null) return <p className="stil text-sm" role="status">Outlook wordt geladen…</p>;
  if (staat === "fout") return (
    <p className="stil text-sm" role="status">
      Outlook kon niet geladen worden. <button className="tekstknop" type="button" onClick={herlaad}>Opnieuw proberen</button>
    </p>
  );
  if (!staat.mailboxen) return (
    <p className="stil text-sm">Er is nog geen mailbox verbonden. <Link className="tekstknop" href="/leads/outlook">Outlook instellen</Link></p>
  );

  return (
    <>
      {staat.mislukt > 0 && (
        <p className="veld-fout mb-3" role="status">
          {staat.mislukt === 1 ? "Eén mailbox kon" : "Een aantal mailboxen konden"} niet worden gelezen.{" "}
          <button type="button" className="tekstknop" onClick={herlaad}>Opnieuw proberen</button>
        </p>
      )}
      {staat.berichten.length === 0 && <p className="stil text-sm">Geen Outlook-mails gevonden voor dit e-mailadres.</p>}
      <div className="divide-y divide-[var(--lijn)]">
        {staat.berichten.map((bericht) => (
          <details key={bericht.id} className="py-3 first:pt-0">
            <summary className="cursor-pointer break-words">
              <strong className="text-sm">{bericht.onderwerp}</strong>
              <span className="stil block mt-1 text-xs">{RICHTINGEN[bericht.richting]} · {bericht.mailbox} · {leadDatum(bericht.tijd)}</span>
            </summary>
            {bericht.tekst && <p className="whitespace-pre-wrap break-words text-sm mt-3">{bericht.tekst}</p>}
            {bericht.heeftBijlagen && <p className="stil text-xs mt-3">Dit bericht bevat bijlagen in Outlook.</p>}
            {bericht.link && <a className="tekstknop mt-3 inline-block" href={bericht.link} target="_blank" rel="noopener noreferrer">Openen in Outlook</a>}
          </details>
        ))}
      </div>
      {staat.meer && <p className="stil text-xs mt-3">Hier staan de recentste gevonden mails. Oudere gesprekken blijven beschikbaar in Outlook.</p>}
    </>
  );
}
