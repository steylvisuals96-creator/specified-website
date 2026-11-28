"use client";

import { useEffect } from "react";
import { BEHEER_ORIGINS } from "@/lib/useVoorbeeld";

/** Naam van het tabblad dat het beheer opent; blijft bij elke navigatie in dat tabblad. */
const VENSTERNAAM = "specified-revisie";

/**
 * Revisiestand. Het beheer toont de website op twee manieren:
 * - In een frame naast het beheer (/revisies/website): code in lib/revisie-overlay.ts.
 * - In een eigen tabblad op ware grootte, geopend door het beheer: code in
 *   lib/revisie-venster.ts, met een balk om op te slaan.
 *
 * Voor gewone bezoekers doet dit niets: zonder frame of zonder tabblad van het beheer
 * stopt het meteen, en de eigenlijke code wordt pas geladen als het beheer antwoordt.
 * We kijken bewust niet naar document.referrer: na een klik op een link is dat de
 * website zelf, en dan viel de revisiestand weg op pagina twee.
 *
 * Protocol in een frame (zie beheer/components/RevisieWebsite.tsx):
 *   beheer -> website  { type: "specified-revisie", modus, pins, toon }
 *   website -> beheer  { type: "specified-revisie", klaar: true, pad }
 *   website -> beheer  { type: "specified-revisie", punt: {...}, pad }
 *   website -> beheer  { type: "specified-revisie", open: "<id>" }
 * In een tabblad: zie lib/revisie-venster.ts (berichten met venster: true).
 */
export default function RevisieModus() {
  useEffect(() => {
    if (!BEHEER_ORIGINS.length) return;
    const inFrame = window.parent !== window;
    const opener = !inFrame && window.name === VENSTERNAAM ? (window.opener as Window | null) : null;
    if (!inFrame && !opener) return;
    const bron = inFrame ? window.parent : opener!;

    let ontvanger: ((data: unknown) => void) | null = null;
    let wachtend: unknown = null;
    let laden = false;
    let stop: (() => void) | null = null;
    let weg = false;

    const bericht = (e: MessageEvent) => {
      if (e.source !== bron || !BEHEER_ORIGINS.includes(e.origin)) return;
      const data = e.data as { type?: unknown; venster?: unknown } | null;
      if (data?.type !== "specified-revisie" || (data.venster === true) !== !inFrame) return;
      if (ontvanger) return ontvanger(data);
      wachtend = data;
      if (laden) return;
      laden = true;
      const start = inFrame
        ? import("@/lib/revisie-overlay").then(({ startRevisie }) => startRevisie(e.origin, bron))
        : import("@/lib/revisie-venster").then(({ startVenster }) => startVenster(e.origin, bron));
      void start.then((r) => {
        if (weg) return r.stop();
        ontvanger = r.ontvang;
        stop = r.stop;
        ontvanger(wachtend);
      });
    };
    addEventListener("message", bericht);

    // In een tabblad melden we ons zelf bij het beheer (dat weet niet wanneer de pagina klaar is).
    // Aan elke beheer-origin: een bericht naar de verkeerde origin komt gewoon niet aan.
    let pogingen = 0;
    const meld = () => {
      if (ontvanger || laden || ++pogingen > 20 || !opener || opener.closed) return clearInterval(tik);
      for (const o of BEHEER_ORIGINS) opener.postMessage({ type: "specified-revisie", venster: true, hallo: true, pad: location.pathname }, o);
    };
    const tik = opener ? setInterval(meld, 1000) : 0;
    if (opener) meld();

    return () => {
      weg = true;
      clearInterval(tik);
      removeEventListener("message", bericht);
      stop?.();
    };
  }, []);
  return null;
}
