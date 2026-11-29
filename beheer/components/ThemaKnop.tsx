"use client";

// Wisselt tussen licht en donker. Het icoon toont wat je krijgt als je klikt.
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { leesThema, zetThema, type Thema } from "@/lib/thema";

/** De laatst gestarte overgang: alleen die mag de klasse weer weghalen (snel dubbelklikken). */
let laatste: ViewTransition | null = null;

export default function ThemaKnop({ className = "", metTekst = false }: { className?: string; metTekst?: boolean }) {
  const [thema, setThema] = useState<Thema | null>(null);
  useEffect(() => setThema(leesThema()), []);
  const naar: Thema = thema === "donker" ? "licht" : "donker";
  const tekst = naar === "donker" ? "Donker thema" : "Licht thema";

  // Zeldzame actie: het nieuwe thema groeit als cirkel uit de knop. Zonder ondersteuning of
  // met weinig beweging wisselt het gewoon.
  const wissel = (e: React.MouseEvent<HTMLButtonElement>) => {
    const zet = () => {
      zetThema(naar);
      setThema(naar);
    };
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return zet();
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const straal = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const wortel = document.documentElement;
    wortel.classList.add("themawissel");
    const overgang = document.startViewTransition(() => flushSync(zet));
    laatste = overgang;
    overgang.ready
      .then(() =>
        wortel.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${straal}px at ${x}px ${y}px)`] },
          { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
        ),
      )
      .catch(() => {});
    overgang.finished.finally(() => {
      if (laatste === overgang) wortel.classList.remove("themawissel");
    });
  };

  return (
    <button
      type="button"
      onClick={wissel}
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
