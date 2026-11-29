"use client";

import { useActionState } from "react";
import RichTekst from "./RichTekst";
import { slaEngelsOp } from "@/lib/acties/vertalen";
import { LEEG } from "@/lib/formulier";
import type { Engels, Tabel, VeldVanRij } from "@/lib/vertaal/bronnen";

/**
 * Het Engels van een vacature, artikel of teamlid: nakijken en zelf
 * verbeteren. Wat je hier aanpast blijft staan zolang het Nederlands van dat
 * veld niet verandert.
 */
export default function EngelsPaneel({ tabel, id, velden, en }: { tabel: Tabel; id: string; velden: VeldVanRij[]; en?: Engels }) {
  const [staat, actie, bezig] = useActionState(slaEngelsOp, LEEG);
  const waarden = en?.velden ?? {};
  const heeft = Object.keys(waarden).length > 0;
  // Nieuwe vertaling binnen: de velden opnieuw opbouwen.
  const versie = JSON.stringify(waarden);

  return (
    <details className="paneel blad mt-8">
      <summary className="cursor-pointer flex flex-wrap items-center gap-3">
        <span className="sectienaam">Engelse versie</span>
        <span className="label" data-toon={heeft ? "goed" : "let-op"}>
          {heeft ? "Vertaald" : "Nog niet vertaald"}
        </span>
      </summary>
      <p className="veld-hint mt-3">
        Wordt automatisch ingevuld als je het Nederlands opslaat. Wat je hier verbetert, blijft staan tot het Nederlands van dat veld verandert. Maak een veld leeg om het
        opnieuw te laten vertalen.
      </p>
      <form key={versie} action={actie} className="mt-5 grid gap-5">
        <input type="hidden" name="__tabel" value={tabel} />
        <input type="hidden" name="__id" value={id} />
        {velden.map((v) => {
          const naam = `en.${v.id}`;
          const w = waarden[v.id];
          if (v.soort === "doc")
            return <RichTekst key={v.id} naam={naam} label={v.label} waarde={w} placeholder="Not translated yet" />;
          const tekstwaarde = Array.isArray(w) ? w.join("\n") : typeof w === "string" ? w : "";
          return (
            <label key={v.id} className="block">
              <span className="veld-label">{v.soort === "lijst" ? `${v.label} (one per line)` : v.label}</span>
              {v.soort === "tekst" ? (
                <input className="invoer w-full" name={naam} defaultValue={tekstwaarde} maxLength={v.max} lang="en" />
              ) : (
                <textarea className="invoer w-full" name={naam} defaultValue={tekstwaarde} rows={v.soort === "lijst" ? 5 : 4} lang="en" />
              )}
            </label>
          );
        })}
        <div className="flex flex-wrap items-center gap-3">
          <button className="knop knop-stil" disabled={bezig}>
            {bezig ? "Opslaan" : "Engels opslaan"}
          </button>
          <p role="status" aria-live="polite" className="text-[13px] text-[var(--stil)]">
            {staat.melding}
          </p>
        </div>
      </form>
    </details>
  );
}
