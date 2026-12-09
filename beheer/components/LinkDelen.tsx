"use client";

import { useEffect, useId, useRef, useState } from "react";
import { UTM_DOELEN, utmLink, type UtmDoel } from "@/lib/statistiek/utm";

/**
 * Knop "Link delen": opent een lijst met de acht doelen (LinkedIn, vacaturesites,
 * mail, nieuwsbrief, QR). Een keuze kopieert de websitelink met UTM naar het klembord,
 * zodat het statistiekenscherm later weet waar een bezoeker of lead vandaan kwam.
 * Uitklaplijst met gewone knoppen: Tab en Enter werken, Escape sluit en zet de focus terug.
 */
const DOELEN = Object.keys(UTM_DOELEN) as UtmDoel[];

function Vink() {
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function LinkDelen({ websiteUrl, pad, campagne }: { websiteUrl: string; pad: string; campagne: string }) {
  const [open, zetOpen] = useState(false);
  const [gekopieerd, zetGekopieerd] = useState<UtmDoel | null>(null);
  const [melding, zetMelding] = useState("");
  const [handmatigeLink, zetHandmatigeLink] = useState("");
  const knop = useRef<HTMLButtonElement>(null);
  const lijst = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    lijst.current?.querySelector("button")?.focus();
    const buiten = (e: PointerEvent) => {
      if (!lijst.current?.contains(e.target as Node) && !knop.current?.contains(e.target as Node)) zetOpen(false);
    };
    const toets = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        zetOpen(false);
        knop.current?.focus();
      }
    };
    document.addEventListener("pointerdown", buiten);
    document.addEventListener("keydown", toets);
    return () => {
      document.removeEventListener("pointerdown", buiten);
      document.removeEventListener("keydown", toets);
    };
  }, [open]);

  async function kopieer(doel: UtmDoel) {
    const link = utmLink(new URL(pad, websiteUrl).href, doel, campagne);
    zetHandmatigeLink("");
    zetGekopieerd(null);
    try {
      await navigator.clipboard.writeText(link);
      zetGekopieerd(doel);
      zetMelding(`Link voor ${UTM_DOELEN[doel].label} gekopieerd.`);
    } catch {
      zetHandmatigeLink(link);
      zetMelding("Kopiëren is geblokkeerd. Je kan de link handmatig kopiëren.");
    }
  }

  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) zetOpen(false);
      }}
    >
      <button
        ref={knop}
        type="button"
        className="knop knop-stil min-h-[44px]!"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          zetOpen(!open);
          zetGekopieerd(null);
          zetHandmatigeLink("");
          zetMelding("");
        }}
      >
        Link delen
        <svg viewBox="0 0 16 16" className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true">
          <path d="M4 6l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div
        ref={lijst}
        id={id}
        hidden={!open}
        className="absolute left-0 z-30 sm:left-auto sm:right-0 mt-2 w-64 rounded-2xl border border-[var(--glasrand)] bg-[var(--paneel-sterk)] p-1.5 shadow-[var(--schaduw-klein)]"
      >
        <p className="px-3 pt-2 pb-1 text-[12px] text-[var(--zwak)]">Kopieer de link met herkomst voor</p>
        <ul>
          {DOELEN.map((doel) => (
            <li key={doel}>
              <button
                type="button"
                onClick={() => kopieer(doel)}
                className="flex w-full min-h-[44px] items-center justify-between gap-3 rounded-xl px-3 text-left text-[13.5px] hover:bg-[var(--vlak)] focus-visible:bg-[var(--vlak)]"
              >
                {UTM_DOELEN[doel].label}
                {gekopieerd === doel && (
                  <span className="inline-flex items-center gap-1 text-[12px] text-[var(--stil)]">
                    <Vink />
                    Gekopieerd
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
        {handmatigeLink && (
          <label className="block p-3 text-[12px]">
            Kopieer de link handmatig
            <input
              className="mt-1 w-full"
              value={handmatigeLink}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
            />
          </label>
        )}
      </div>
      <p role="status" className="sr-only">
        {melding}
      </p>
    </div>
  );
}
