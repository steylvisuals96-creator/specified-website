"use client";

import { useEffect, useState } from "react";
import { leesThema, zetThema, type Thema } from "@/lib/thema";
import { useUi } from "@/components/UiContext";

/** Schakelt tussen het donkere en het lichte thema. */
export default function ThemaKnop({ metTekst }: { metTekst?: boolean }) {
  // Tot de browser het weet, gaan we uit van donker (de standaard).
  const [thema, setThema] = useState<Thema>("donker");
  const t = useUi().thema;
  useEffect(() => setThema(leesThema()), []);

  const ander: Thema = thema === "licht" ? "donker" : "licht";
  const label = ander === "licht" ? t.licht : t.donker;

  return (
    <button
      type="button"
      className="thema-knop"
      data-tekst={metTekst || undefined}
      data-bewerk={metTekst ? `ui.thema.${ander}` : undefined}
      aria-label={metTekst ? undefined : t.wissel(label)}
      title={metTekst ? undefined : label}
      onClick={() => {
        zetThema(ander);
        setThema(ander);
      }}
    >
      <span className="icoonwissel" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" data-uit={ander !== "licht" || undefined}>
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
        </svg>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" data-uit={ander === "licht" || undefined}>
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
        </svg>
      </span>
      {metTekst && <span>{label}</span>}
    </button>
  );
}
