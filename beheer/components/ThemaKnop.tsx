"use client";

// Wisselt tussen licht en donker. Het icoon toont wat je krijgt als je klikt.
import { useEffect, useState } from "react";
import { leesThema, zetThema, type Thema } from "@/lib/thema";

export default function ThemaKnop({ className = "", metTekst = false }: { className?: string; metTekst?: boolean }) {
  const [thema, setThema] = useState<Thema | null>(null);
  useEffect(() => setThema(leesThema()), []);
  const naar: Thema = thema === "donker" ? "licht" : "donker";
  const tekst = naar === "donker" ? "Donker thema" : "Licht thema";

  return (
    <button
      type="button"
      onClick={() => {
        zetThema(naar);
        setThema(naar);
      }}
      aria-label={metTekst ? undefined : tekst}
      title={metTekst ? undefined : tekst}
      className={className}
    >
      <span className="icoonwissel" aria-hidden="true">
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-none stroke-current stroke-[1.5]" data-uit={naar !== "donker" || undefined}>
          <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" strokeLinejoin="round" />
        </svg>
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] fill-none stroke-current stroke-[1.5]" data-uit={naar === "donker" || undefined}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" strokeLinecap="square" />
        </svg>
      </span>
      {metTekst && <span>{tekst}</span>}
    </button>
  );
}
