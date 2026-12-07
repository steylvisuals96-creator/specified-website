"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { verplaatsLead } from "@/lib/acties/leads";
import { AFGESLOTEN, BRONNEN, korteDatum, opvolgStand, type Soort } from "@/lib/leads";

export type BordLead = {
  id: string;
  naam: string;
  /** Bedrijf (bedrijven) of vacature (kandidaten). */
  onder: string | null;
  bron: string;
  fase: string;
  opvolgenOp: string | null;
  opvolgActie: string | null;
  cv: boolean;
  aangemaakt: string;
  eigenaar: string | null;
};

const initialen = (naam: string) =>
  naam
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/**
 * Het pipelinebord: één kolom per fase. Verplaatsen kan op twee manieren:
 * slepen (muis) of de keuzelijst op de kaart (toetsenbord, aanraakscherm).
 * De kaart verhuist meteen; lukt het opslaan niet, dan springt ze terug.
 */
export default function LeadBord({ soort, fasen, leads: begin, alsLijst, alleenOpvolgen, zoekt }: {
  soort: Soort;
  fasen: Record<string, string>;
  leads: BordLead[];
  alsLijst: boolean;
  alleenOpvolgen: boolean;
  zoekt: boolean;
}) {
  const [leads, wijzigFase] = useOptimistic(
    begin,
    (huidigeLeads, { id, fase }: { id: string; fase: string }) =>
      huidigeLeads.map((lead) => (lead.id === id ? { ...lead, fase } : lead)),
  );
  const [melding, setMelding] = useState<{ ok: boolean; tekst: string } | null>(null);
  const [sleept, setSleept] = useState<string | null>(null);
  const [boven, setBoven] = useState<string | null>(null);
  const [, start] = useTransition();

  function verplaats(id: string, fase: string) {
    const lead = leads.find((l) => l.id === id);
    if (!lead || lead.fase === fase) return;
    setMelding(null);
    start(async () => {
      wijzigFase({ id, fase });
      const res = await verplaatsLead(id, soort, fase);
      setMelding(res.ok
        ? { ok: true, tekst: `${lead.naam} staat nu in ${fasen[fase]}.` }
        : { ok: false, tekst: res.melding ?? "Verplaatsen lukte niet. Probeer het opnieuw." });
    });
  }

  const metOpvolging = leads.map((lead) => ({ lead, stand: opvolgStand(lead.opvolgenOp, lead.fase) }));
  const vandaag = metOpvolging.filter(({ stand }) => stand === "vandaag").length;
  const teLaat = metOpvolging.filter(({ stand }) => stand === "achterstallig").length;
  const open = leads.filter((lead) => !AFGESLOTEN.has(lead.fase)).length;
  const zichtbaar = alleenOpvolgen
    ? metOpvolging.filter(({ stand }) => stand === "vandaag" || stand === "achterstallig")
    : metOpvolging;

  return (
    <>
      <dl className="bord-overzicht" aria-label="Overzicht van de leads">
        <div><dt>{zoekt ? "Gevonden" : "Leads"}</dt><dd>{leads.length}</dd></div>
        <div><dt>Open</dt><dd>{open}</dd></div>
        <div data-toon={vandaag > 0 ? "let-op" : undefined}><dt>Vandaag opvolgen</dt><dd>{vandaag}</dd></div>
        <div data-toon={teLaat > 0 ? "fout" : undefined}><dt>Te laat</dt><dd>{teLaat}</dd></div>
      </dl>
      <p role="status" className={melding ? `mb-3 text-sm ${melding.ok ? "stil" : "veld-fout"}` : "sr-only"}>
        {melding?.tekst}
      </p>
      {zichtbaar.length === 0 && (
        <p className="stil mb-4 text-sm">
          {zoekt ? "Geen resultaten voor deze filters."
            : alleenOpvolgen ? "Geen leads om vandaag of eerder op te volgen."
            : soort === "bedrijf" ? "Nog geen bedrijfsleads. Voeg een lead toe of wacht op een aanvraag via de website."
            : "Nog geen kandidaten. Voeg een kandidaat toe of wacht op een sollicitatie via de website."}
        </p>
      )}
      <div className="bord" data-lijst={alsLijst || undefined} role="list" aria-label="Leadfasen">
        {Object.entries(fasen).map(([fase, label]) => {
          const inKolom = zichtbaar.filter(({ lead }) => lead.fase === fase);
          return (
            <section
              key={fase}
              role="listitem"
              aria-labelledby={`kolom-${fase}`}
              className="bord-kolom"
              data-fase={fase}
              data-boven={boven === fase || undefined}
              data-afgesloten={AFGESLOTEN.has(fase) || undefined}
              onDragOver={(e) => {
                if (!sleept) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setBoven(fase);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setBoven(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/lead") || sleept;
                setBoven(null);
                setSleept(null);
                if (id) verplaats(id, fase);
              }}
            >
              <header className="bord-kolomkop">
                <h2 id={`kolom-${fase}`} className="etiket">
                  {label}
                </h2>
                <span className="teller">{inKolom.length}</span>
              </header>
              {inKolom.length === 0 ? (
                <p className="bord-leeg">Geen leads</p>
              ) : (
                <ul className="bord-kaarten">
                  {inKolom.map(({ lead: l, stand: st }) => (
                    <li
                      key={l.id}
                      className="bord-kaart"
                      draggable
                      data-sleept={sleept === l.id || undefined}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/lead", l.id);
                        e.dataTransfer.effectAllowed = "move";
                        setSleept(l.id);
                      }}
                      onDragEnd={() => {
                        setSleept(null);
                        setBoven(null);
                      }}
                    >
                      <Link href={`/leads/${l.id}`} className="block group" draggable={false}>
                        <span className="flex items-start justify-between gap-2">
                          <span className="font-medium leading-snug break-words min-w-0 group-hover:underline underline-offset-2">{l.naam}</span>
                          {l.eigenaar && (
                            <span className="bord-eigenaar" title={`Eigenaar: ${l.eigenaar}`} aria-label={`Eigenaar: ${l.eigenaar}`}>
                              {initialen(l.eigenaar)}
                            </span>
                          )}
                        </span>
                        {l.onder && <span className="block stil text-[13px] mt-0.5 break-words">{l.onder}</span>}
                      </Link>
                      <div className="flex flex-wrap gap-1.5 mt-2.5">
                        <span className="label">{BRONNEN[l.bron as keyof typeof BRONNEN] ?? l.bron}</span>
                        {l.cv && <span className="label">Cv</span>}
                      </div>
                      {!AFGESLOTEN.has(l.fase) && (st || l.opvolgActie) && (
                        <div className="bord-opvolging">
                          {st && l.opvolgenOp && (
                            <time dateTime={l.opvolgenOp} data-toon={st}>
                              {st === "vandaag" ? "Vandaag opvolgen" : st === "achterstallig"
                                ? `Te laat sinds ${korteDatum(l.opvolgenOp)}`
                                : `Opvolgen op ${korteDatum(l.opvolgenOp)}`}
                            </time>
                          )}
                          {l.opvolgActie && <p>{l.opvolgActie}</p>}
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 mt-3">
                        <label className="sr-only" htmlFor={`fase-${l.id}`}>
                          Fase van {l.naam}
                        </label>
                        <select id={`fase-${l.id}`} className="bord-fase" value={l.fase} onChange={(e) => verplaats(l.id, e.target.value)}>
                          {Object.entries(fasen).map(([f, lab]) => (
                            <option key={f} value={f}>
                              {lab}
                            </option>
                          ))}
                        </select>
                        <time className="stil text-[11.5px] tabular-nums whitespace-nowrap" dateTime={l.aangemaakt} title="Binnengekomen">
                          {korteDatum(l.aangemaakt)}
                        </time>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
