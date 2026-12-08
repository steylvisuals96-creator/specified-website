"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { klikSoort, vitalPad } from "@/lib/meting";
import { meldKlik, stuurMelding } from "@/lib/meting-client";

/**
 * Eigen bezoekersmeting zonder cookies: een paginaweergave bij elke padwissel, klikken
 * op contact en sollicitatieknoppen, en de snelheid zoals de bezoeker ze ervaart.
 * Staat los van Vercel Analytics en de cookiebanner (keuze Sam, 2026-12-08).
 */
// Dev (StrictMode) voert effecten twee keer uit; hiermee telt één bezoek aan een pad maar één keer.
let laatstePad: string | null = null;
const verstuurdeVitals = new Set<string>();

const VITAL_NAMEN = ["LCP", "INP", "CLS", "FCP", "TTFB"];

// Buiten de component: useReportWebVitals registreert opnieuw bij elke nieuwe functie,
// dus een inline-callback zou bij elke paginawissel extra waarnemers toevoegen.
// Eén eindwaarde per meting per navigatie (dev registreert de waarnemers dubbel).
function meldVital(m: { id: string; name: string; value: number; navigationURL?: string; navigationId?: string | number }) {
  const sleutel = `${m.name}|${m.navigationId ?? m.id}`;
  if (!VITAL_NAMEN.includes(m.name) || verstuurdeVitals.has(sleutel)) return;
  verstuurdeVitals.add(sleutel);
  stuurMelding({ soort: "vital", naam: m.name, waarde: Math.round(m.value * 1000) / 1000, pad: vitalPad(m.navigationURL, window.location.pathname) });
}

export default function Meting() {
  const pad = usePathname();
  const eerste = useRef(true);

  useEffect(() => {
    if (!pad || pad === laatstePad) return;
    laatstePad = pad;
    const zoek = new URLSearchParams(window.location.search);
    let verwijzer: string | null = null;
    if (eerste.current) {
      eerste.current = false;
      try {
        const r = document.referrer ? new URL(document.referrer) : null;
        verwijzer = r && r.host !== window.location.host ? document.referrer : null;
      } catch {
        verwijzer = null;
      }
    }
    stuurMelding({
      soort: "weergave",
      pad,
      taal: pad === "/en" || pad.startsWith("/en/") ? "en" : "nl",
      verwijzer,
      utm: { source: zoek.get("utm_source"), medium: zoek.get("utm_medium"), campaign: zoek.get("utm_campaign") },
    });
  }, [pad]);

  useEffect(() => {
    const klik = (e: MouseEvent) => {
      const doel = e.target instanceof Element ? e.target.closest("a[href], [data-meet]") : null;
      if (!doel) return;
      const soort = klikSoort({ href: doel.getAttribute("href") ?? "", dataMeet: doel.getAttribute("data-meet") });
      if (soort) meldKlik(soort);
    };
    document.addEventListener("click", klik, { capture: true });
    return () => document.removeEventListener("click", klik, { capture: true });
  }, []);

  useReportWebVitals(meldVital);

  return null;
}
