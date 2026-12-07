"use client";

import { useActionState, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { noteerContactmoment } from "@/lib/acties/lead-dossier";
import { LEEG } from "@/lib/formulier";
import { BIJLAGE_ACCEPT, BIJLAGE_MAX, KANALEN, type Kanaal } from "@/lib/lead-dossier";
import { vandaag } from "@/lib/leads";

export function ContactmomentFormulier({ id, naam }: { id: string; naam: string }) {
  const [kanaal, setKanaal] = useState<Kanaal>("mail");
  const [bericht, setBericht] = useState("");
  const [onderwerp, setOnderwerp] = useState("");
  const [datum, setDatum] = useState(vandaag);
  const [richting, setRichting] = useState("ontvangen");
  const [staat, actie, bezig] = useActionState(async (vorige: typeof LEEG, fd: FormData) => {
    const resultaat = await noteerContactmoment(vorige, fd);
    if (resultaat.ok) {
      setBericht("");
      setOnderwerp("");
    }
    return resultaat;
  }, LEEG);

  return (
    <form action={actie} className="space-y-4 mt-4">
      <input type="hidden" name="lead" value={id} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="veld-label">
          Kanaal
          <select className="invoer mt-1.5" name="kanaal" value={kanaal} onChange={(e) => setKanaal(e.target.value as Kanaal)}>
            {Object.entries(KANALEN).map(([waarde, label]) => <option key={waarde} value={waarde}>{label}</option>)}
          </select>
        </label>
        {(kanaal === "mail" || kanaal === "whatsapp") && (
          <label className="veld-label">
            Richting
            <select className="invoer mt-1.5" name="richting" value={richting} onChange={(e) => setRichting(e.target.value)}>
              <option value="ontvangen">Ontvangen</option>
              <option value="verzonden">Verzonden</option>
            </select>
          </label>
        )}
        <label className="veld-label">
          Datum
          <input className="invoer mt-1.5" name="op" type="date" required value={datum} max={vandaag()} onChange={(e) => setDatum(e.target.value)} />
        </label>
      </div>
      <label className="veld-label">
        Onderwerp (optioneel)
        <input className="invoer mt-1.5" name="onderwerp" maxLength={200} value={onderwerp} onChange={(e) => setOnderwerp(e.target.value)} />
      </label>
      <label className="veld-label">
        Bericht of samenvatting
        <textarea className="invoer mt-1.5" name="tekst" value={bericht} onChange={(e) => setBericht(e.target.value)} rows={4} maxLength={8000} required />
      </label>
      {staat.melding && <p role="status" className={staat.ok ? "stil text-sm" : "veld-fout"}>{staat.melding}</p>}
      <button className="knop knop-stil" disabled={bezig}>{bezig ? "Bezig met opslaan…" : `Opslaan als ${naam}`}</button>
    </form>
  );
}

export function BijlageFormulier({ id }: { id: string }) {
  const [bezig, setBezig] = useState(false);
  const [melding, setMelding] = useState<{ ok: boolean; tekst: string } | null>(null);
  const router = useRouter();

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (bezig) return;
    const formulier = e.currentTarget;
    const data = new FormData(formulier);
    const bestand = data.get("bestand");
    if (!(bestand instanceof File) || bestand.size < 1 || bestand.size > BIJLAGE_MAX) {
      setMelding({ ok: false, tekst: "Kies een bestand van maximaal 4 MB." });
      return;
    }
    setMelding(null);
    setBezig(true);
    try {
      const antwoord = await fetch(`/leads/${id}/bijlagen`, { method: "POST", body: data });
      const inhoud = await antwoord.json().catch(() => null);
      if (!antwoord.ok || !inhoud?.ok) {
        setMelding({ ok: false, tekst: inhoud?.melding || "Uploaden lukte niet. Probeer het opnieuw." });
        return;
      }
      formulier.reset();
      setMelding({ ok: true, tekst: "Bijlage toegevoegd." });
      router.refresh();
    } catch {
      setMelding({ ok: false, tekst: "Uploaden lukte niet. Probeer het opnieuw." });
    } finally {
      setBezig(false);
    }
  }

  return (
    <form onSubmit={upload} className="space-y-3 mt-4">
      <label className="veld-label">
        Bestand
        <input className="invoer mt-1.5" name="bestand" type="file" accept={BIJLAGE_ACCEPT} required aria-describedby="dossier-bijlage-hint" />
      </label>
      <p className="stil text-xs" id="dossier-bijlage-hint">PDF, Office, JPG, PNG of Outlook-mail (.eml), tot 4 MB per bestand.</p>
      {melding && <p role="status" className={melding.ok ? "stil text-sm" : "veld-fout"}>{melding.tekst}</p>}
      <button className="knop knop-stil" disabled={bezig}>{bezig ? "Bezig met uploaden…" : "Bijlage uploaden"}</button>
    </form>
  );
}
