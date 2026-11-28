"use client";

import { useEffect } from "react";
import { BEHEER_ORIGINS } from "@/lib/useVoorbeeld";

/**
 * Revisiestand: het beheer toont de echte website in een frame (/revisies/website)
 * en wie daar klikt, plaatst een opmerking op die plek.
 *
 * Voor gewone bezoekers doet dit niets: buiten een frame stopt het meteen, en de
 * eigenlijke code (lib/revisie-overlay.ts) wordt pas geladen als het beheer zich
 * meldt. We kijken bewust niet naar document.referrer: na een klik op een link in
 * het frame is dat de website zelf, en dan viel de revisiestand weg op pagina twee.
 *
 * Protocol (zie beheer/components/RevisieWebsite.tsx):
 *   beheer -> website  { type: "specified-revisie", modus, pins, toon }
 *   website -> beheer  { type: "specified-revisie", klaar: true, pad }
 *   website -> beheer  { type: "specified-revisie", punt: {...}, pad }
 *   website -> beheer  { type: "specified-revisie", open: "<id>" }
 */
export default function RevisieModus() {
  useEffect(() => {
    if (window.parent === window || !BEHEER_ORIGINS.length) return;
    let ontvanger: ((data: unknown) => void) | null = null;
    let wachtend: unknown = null;
    let laden = false;
    let stop: (() => void) | null = null;
    let weg = false;

    const bericht = (e: MessageEvent) => {
      if (e.source !== window.parent || !BEHEER_ORIGINS.includes(e.origin)) return;
      if ((e.data as { type?: unknown })?.type !== "specified-revisie") return;
      if (ontvanger) return ontvanger(e.data);
      wachtend = e.data;
      if (laden) return;
      laden = true;
      void import("@/lib/revisie-overlay").then(({ startRevisie }) => {
        if (weg) return;
        const r = startRevisie(e.origin, window.parent);
        ontvanger = r.ontvang;
        stop = r.stop;
        ontvanger(wachtend);
      });
    };
    addEventListener("message", bericht);
    return () => {
      weg = true;
      removeEventListener("message", bericht);
      stop?.();
    };
  }, []);
  return null;
}
