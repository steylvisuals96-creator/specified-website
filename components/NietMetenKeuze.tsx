"use client";

import { useSyncExternalStore } from "react";
import { NIET_METEN_KEY } from "@/lib/meting";

const EVENT = "specified:niet-meten";
function abonneer(melding: () => void) {
  window.addEventListener("storage", melding);
  window.addEventListener(EVENT, melding);
  return () => {
    window.removeEventListener("storage", melding);
    window.removeEventListener(EVENT, melding);
  };
}
function lees(): boolean {
  try {
    return window.localStorage.getItem(NIET_METEN_KEY) === "1";
  } catch {
    return false;
  }
}

/** Knop voor het team: dit toestel niet meetellen in de eigen bezoekersstatistieken (localStorage, geen cookie). */
export default function NietMetenKeuze({ en }: { en: boolean }) {
  const uit = useSyncExternalStore<boolean | null>(abonneer, lees, () => null);

  function zet(waarde: boolean) {
    try {
      if (waarde) window.localStorage.setItem(NIET_METEN_KEY, "1");
      else window.localStorage.removeItem(NIET_METEN_KEY);
      window.dispatchEvent(new Event(EVENT));
    } catch {
      /* geen opslag beschikbaar */
    }
  }

  if (uit === null) return null;
  return (
    <div role="status" aria-live="polite">
      <p>
        {uit
          ? en
            ? "This device is not counted in the visitor statistics."
            : "Dit toestel telt niet mee in de bezoekersstatistieken."
          : en
            ? "This device is counted in the visitor statistics."
            : "Dit toestel telt mee in de bezoekersstatistieken."}
      </p>
      <button type="button" className="btn btn-primary" onClick={() => zet(!uit)}>
        {uit ? (en ? "Count this device again" : "Toch weer meetellen") : en ? "Don't count this device" : "Dit toestel niet meetellen"}
      </button>
    </div>
  );
}
