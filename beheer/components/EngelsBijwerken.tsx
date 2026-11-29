"use client";

import { useActionState } from "react";
import { werkEngelsBij } from "@/lib/acties/vertalen";
import { LEEG } from "@/lib/formulier";

/** Balk op het overzicht zolang er teksten zijn zonder actueel Engels. */
export default function EngelsBijwerken({ aantal }: { aantal: number }) {
  const [staat, actie, bezig] = useActionState(werkEngelsBij, LEEG);
  if (!aantal && !staat.melding) return null;
  return (
    <form action={actie} className="paneel blad mb-4 flex flex-wrap items-center justify-between gap-3">
      <p role="status" aria-live="polite" className="text-[13.5px]">
        {staat.melding ?? `Bij ${aantal} ${aantal === 1 ? "tekst" : "teksten"} loopt het Engels achter.`}
      </p>
      {aantal > 0 && (
        <button className="knop knop-stil knop-klein" disabled={bezig}>
          {bezig ? "Bezig met vertalen" : "Engels bijwerken"}
        </button>
      )}
    </form>
  );
}
