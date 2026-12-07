"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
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
export default function LeadBord({ soort, fasen, leads: begin }: { soort: Soort; fasen: Record<string, string>; leads: BordLead[] }) {
  const [leads, setLeads] = useState(begin);
  const [melding, setMelding] = useState<{ ok: boolean; tekst: string } | null>(null);
  const [sleept, setSleept] = useState<string | null>(null);
  const [boven, setBoven] = useState<string | null>(null);
  const [, start] = useTransition();

  function verplaats(id: string, fase: string) {
    const lead = leads.find((l) => l.id === id);
    if (!lead || lead.fase === fase) return;
    const vorige = lead.fase;
    setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, fase } : l)));
    start(async () => {
      const res = await verplaatsLead(id, soort, fase);
      if (res.ok) {
        setMelding({ ok: true, tekst: `${lead.naam} staat nu in ${fasen[fase]}.` });
      } else {
        setLeads((ls) => ls.map((l) => (l.id === id ? { ...l, fase: vorige } : l)));
        setMelding({ ok: false, tekst: res.melding ?? "Verplaatsen lukte niet. Probeer het opnieuw." });
      }
    });
  }

  return (
    <>
      <p aria-live="polite" className={`text-sm min-h-5 mb-2 ${melding?.ok === false ? "veld-fout" : "stil"}`}>
        {melding?.tekst}
      </p>
      <div className="bord" role="list" aria-label="Pipeline">
        {Object.entries(fasen).map(([fase, label]) => {
          const inKolom = leads.filter((l) => l.fase === fase);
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
              <header className="flex items-center justify-between gap-2 px-1 pb-3">
                <h2 id={`kolom-${fase}`} className="etiket">
                  {label}
                </h2>
                <span className="teller">{inKolom.length}</span>
              </header>
              <ul className="space-y-2.5 min-h-24">
                {inKolom.map((l) => {
                  const st = opvolgStand(l.opvolgenOp, l.fase);
                  return (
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
                        {st && (
                          <span className="label" data-toon={st === "achterstallig" ? "fout" : st === "vandaag" ? "let-op" : undefined} title={l.opvolgActie ?? undefined}>
                            {st === "achterstallig" ? "Te laat: " : st === "vandaag" ? "Vandaag: " : "Opvolgen "}
                            {st === "vandaag" ? l.opvolgActie || "opvolgen" : korteDatum(l.opvolgenOp!)}
                          </span>
                        )}
                      </div>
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
                        <span className="stil text-[11.5px] tabular-nums whitespace-nowrap" title="Binnengekomen">
                          {korteDatum(l.aangemaakt)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
