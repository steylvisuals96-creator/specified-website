"use client";

import { magMeten, metingHosts, NIET_METEN_KEY, type Klik } from "./meting";

/** Mag dit toestel op deze pagina gemeten worden? (geen frame, geen revisietabblad, geen bot, niet uitgesloten) */
export function metenToegestaan(): boolean {
  if (typeof window === "undefined") return false;
  let uitgesloten = false;
  try {
    uitgesloten = window.localStorage.getItem(NIET_METEN_KEY) === "1";
  } catch {
    /* geen opslag: gewoon meten */
  }
  let inFrame = true;
  try {
    inFrame = window.self !== window.top;
  } catch {
    inFrame = true;
  }
  return magMeten({
    host: window.location.hostname,
    inFrame,
    vensterNaam: window.name,
    webdriver: Boolean(navigator.webdriver),
    uitgesloten,
    hosts: metingHosts(process.env.NEXT_PUBLIC_METING_HOSTS),
  });
}

export function stuurMelding(melding: Record<string, unknown>) {
  if (!metenToegestaan()) return;
  const body = JSON.stringify(melding);
  try {
    if (navigator.sendBeacon?.("/api/m", new Blob([body], { type: "application/json" }))) return;
  } catch {
    /* terugval hieronder */
  }
  void fetch("/api/m", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
}

export const meldKlik = (klik: Klik, pad = window.location.pathname) => stuurMelding({ soort: "klik", klik, pad });
