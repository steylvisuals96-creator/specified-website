"use client";

import { useActionState, useRef, useState } from "react";
import { slaLinkedInConceptOp } from "@/lib/acties/vacatures";
import { LEEG } from "@/lib/formulier";
import { LINKEDIN_CONCEPT_MAX } from "@/lib/linkedin";
import { Tekstvak } from "./Velden";

export default function LinkedInConcept({ id, tekst, vacatureLink, actief }: {
  id: string;
  tekst: string;
  vacatureLink: string;
  actief: boolean;
}) {
  const [staat, actie, bezig] = useActionState(slaLinkedInConceptOp.bind(null, id), LEEG);
  const [kopie, zetKopie] = useState("");
  const veld = useRef<HTMLDivElement>(null);

  async function kopieerBericht() {
    const inhoud = veld.current?.querySelector("textarea")?.value.trim();
    if (!inhoud) {
      zetKopie("Vul eerst de tekst van het concept in.");
      return;
    }
    try {
      await navigator.clipboard.writeText(`${inhoud}\n\n${vacatureLink}`);
      zetKopie("Bericht en vacaturelink gekopieerd.");
    } catch {
      const tekstvak = veld.current?.querySelector("textarea");
      tekstvak?.focus();
      tekstvak?.select();
      zetKopie("Automatisch kopiëren is niet gelukt. Kopieer de geselecteerde tekst en de link hierboven.");
    }
  }

  return (
    <form action={actie} onReset={(e) => e.preventDefault()} className="paneel mt-8 flex max-w-3xl flex-col gap-5">
      <h2 className="text-xl font-semibold">LinkedIn-postconcept</h2>
      <div ref={veld} onInput={() => zetKopie("")}>
        <Tekstvak naam="concept" label="Bericht voor de bedrijfspagina" waarde={tekst} rijen={7} max={LINKEDIN_CONCEPT_MAX} />
      </div>
      {actief ? (
        <a className="tekstknop break-all self-start" href={vacatureLink} target="_blank" rel="noopener noreferrer">{vacatureLink}</a>
      ) : (
        <p className="veld-hint">Deze vacature staat niet open. Maak ze actief en zichtbaar om het bericht met de vacaturelink te kopiëren.</p>
      )}
      <div className="flex flex-wrap gap-3">
        <button className="knop" disabled={bezig}>{bezig ? "Bezig met opslaan" : "Concept opslaan"}</button>
        {actief && (
          <button type="button" className="tekstknop" onClick={kopieerBericht}>Kopieer bericht en link</button>
        )}
      </div>
      <p role="status" hidden={!kopie && !staat.melding}>{kopie || staat.melding}</p>
    </form>
  );
}
