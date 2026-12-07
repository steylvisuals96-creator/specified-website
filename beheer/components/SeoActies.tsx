"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { controleerSeo, startSeo } from "@/lib/acties/seo";

export function SeoVerbindingControleren() {
  const [resultaat, actie, bezig] = useActionState(controleerSeo, null);

  return (
    <form action={actie} className="space-y-3">
      <button className="knop knop-stil knop-klein" type="submit" disabled={bezig}>
        {bezig ? "Controleren…" : "Controleer website en Google"}
      </button>
      <div aria-live="polite">
        {resultaat && <ul className="text-sm space-y-2 border-t border-[var(--lijn)] pt-3">
          <li>{resultaat.website}</li>
          <li>{resultaat.zoekdata}</li>
        </ul>}
      </div>
    </form>
  );
}

function Startknop() {
  const { pending } = useFormStatus();

  return (
    <>
      <button className="knop knop-klein" type="submit" disabled={pending}>
        {pending ? "Ronde bezig…" : "Start SEO-ronde"}
      </button>
      {pending && <p role="status" className="stil text-sm">Het onderzoek kan enkele minuten duren.</p>}
    </>
  );
}

export function SeoRondeStarten() {
  return (
    <details className="border-t border-[var(--lijn)] pt-4">
      <summary className="cursor-pointer font-medium">Handmatige ronde starten</summary>
      <form className="mt-3 space-y-3" action={startSeo}>
        <p className="stil text-sm">De geplande ronde slaat deze week over. Voorstellen blijven klaarstaan voor beoordeling. De handmatige ronde maakt geen AI-cover.</p>
        <label className="flex items-start gap-2 text-sm">
          <input className="mt-1 shrink-0" type="checkbox" name="bevestig" value="ja" required />
          Ik ga akkoord met het verbruik van AI Gateway voor onderzoek en tekst.
        </label>
        <Startknop />
      </form>
    </details>
  );
}
