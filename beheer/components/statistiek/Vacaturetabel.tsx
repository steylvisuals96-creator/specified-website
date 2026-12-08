"use client";

import Link from "next/link";
import { useState } from "react";
import { KANAAL_LABEL } from "@/lib/statistiek/kanaal";
import { deel } from "@/lib/statistiek/periode";
import type { Vacaturecijfer } from "@/lib/statistiek/data";

/**
 * Vacatures met bezoekers, sollicitaties en conversie. Elke kolom is sorteerbaar
 * (knop in de kop, aria-sort voor schermlezers); open en ingevulde vacatures staan apart.
 */
type Kolom = "titel" | "bezoekers" | "sollicitatiesWeb" | "conversie" | "kandidatenAnder" | "topKanaal";
const KOLOMMEN: { sleutel: Kolom; label: string; rechts: boolean }[] = [
  { sleutel: "titel", label: "Vacature", rechts: false },
  { sleutel: "bezoekers", label: "Bekeken", rechts: true },
  { sleutel: "sollicitatiesWeb", label: "Sollicitaties via de website", rechts: true },
  { sleutel: "conversie", label: "Conversie", rechts: true },
  { sleutel: "kandidatenAnder", label: "Zelf of Bullhorn", rechts: true },
  { sleutel: "topKanaal", label: "Belangrijkste kanaal", rechts: false },
];

const conversie = (v: Vacaturecijfer) => deel(v.sollicitatiesWeb, v.bezoekers);
const kanaal = (k: string | null) => (k ? (KANAAL_LABEL[k as keyof typeof KANAAL_LABEL] ?? k) : "–");
const getal = (n: number) => n.toLocaleString("nl-BE");
const procent = (d: number | null) => (d === null ? "–" : `${(d * 100).toLocaleString("nl-BE", { maximumFractionDigits: 1 })}%`);

function waarde(v: Vacaturecijfer, k: Kolom): string | number {
  if (k === "titel") return v.titel.toLocaleLowerCase("nl-BE");
  if (k === "topKanaal") return kanaal(v.topKanaal).toLocaleLowerCase("nl-BE");
  if (k === "conversie") return conversie(v) ?? -1;
  return v[k];
}

export default function Vacaturetabel({ rijen }: { rijen: Vacaturecijfer[] }) {
  const [sortering, zetSortering] = useState<{ kolom: Kolom; op: boolean }>({ kolom: "bezoekers", op: false });

  const gesorteerd = [...rijen].sort((a, b) => {
    const x = waarde(a, sortering.kolom);
    const y = waarde(b, sortering.kolom);
    const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "nl-BE");
    return (sortering.op ? r : -r) || a.titel.localeCompare(b.titel, "nl-BE");
  });
  const kies = (kolom: Kolom) =>
    zetSortering((s) => (s.kolom === kolom ? { kolom, op: !s.op } : { kolom, op: kolom === "titel" || kolom === "topKanaal" }));

  const tabel = (titel: string, lijst: Vacaturecijfer[], i: number) => (
    <section className="paneel opkomst min-w-0" style={{ "--i": i } as React.CSSProperties} aria-label={titel}>
      <h2 className="etiket mb-3">{titel}</h2>
      {lijst.length === 0 ? (
        <p className="text-sm text-[var(--stil)]">Geen vacatures in deze lijst.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px] min-w-[44rem]">
            <thead>
              <tr className="text-[12px] text-[var(--zwak)]">
                {KOLOMMEN.map((k) => {
                  const actief = sortering.kolom === k.sleutel;
                  return (
                    <th
                      key={k.sleutel}
                      scope="col"
                      aria-sort={actief ? (sortering.op ? "ascending" : "descending") : undefined}
                      className={`pb-2 font-normal ${k.rechts ? "text-right pl-3" : "text-left pr-3"}`}
                    >
                      <button
                        type="button"
                        onClick={() => kies(k.sleutel)}
                        className={`inline-flex items-center gap-1 min-h-6 hover:text-[var(--tekst)] ${actief ? "text-[var(--tekst)]" : ""}`}
                      >
                        {k.label}
                        <span aria-hidden="true" className={actief ? "" : "opacity-0"}>
                          {sortering.op ? "↑" : "↓"}
                        </span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {lijst.map((v) => (
                <tr key={v.slug} className="border-t border-[var(--lijn)]">
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    {v.id ? (
                      <Link href={`/vacatures/${v.id}`} className="underline decoration-[var(--lijn)] underline-offset-2 hover:decoration-current">
                        {v.titel}
                      </Link>
                    ) : (
                      v.titel
                    )}
                  </th>
                  <td className="py-2 pl-3 text-right cijfer">{getal(v.bezoekers)}</td>
                  <td className="py-2 pl-3 text-right cijfer">{getal(v.sollicitatiesWeb)}</td>
                  <td className="py-2 pl-3 text-right cijfer">{procent(conversie(v))}</td>
                  <td className="py-2 pl-3 text-right cijfer">{getal(v.kandidatenAnder)}</td>
                  <td className="py-2 pl-3 text-[var(--stil)]">{kanaal(v.topKanaal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );

  const open = gesorteerd.filter((v) => !v.ingevuld);
  const ingevuld = gesorteerd.filter((v) => v.ingevuld);
  return (
    <div className="grid gap-4 grid-cols-[minmax(0,1fr)]">
      {tabel("Open vacatures", open, 0)}
      {ingevuld.length > 0 && tabel("Ingevulde vacatures", ingevuld, 1)}
    </div>
  );
}
