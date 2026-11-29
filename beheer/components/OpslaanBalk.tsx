"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import type { Resultaat } from "@/lib/formulier";

function Knop({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="knop" disabled={pending}>
      {pending ? "Opslaan" : label}
    </button>
  );
}

const tijd = (iso: string) => new Date(iso).toLocaleTimeString("nl-BE", { hour: "2-digit", minute: "2-digit" });

/**
 * Vaste balk onderaan een formulier: opslaan, en of er nog niet opgeslagen
 * wijzigingen zijn. Waarschuwt bij wegnavigeren met openstaande wijzigingen.
 */
export default function OpslaanBalk({
  staat,
  formId,
  label = "Opslaan",
  extra,
}: {
  staat: Resultaat;
  formId: string;
  label?: string;
  extra?: React.ReactNode;
}) {
  const [gewijzigd, setGewijzigd] = useState(false);

  useEffect(() => {
    const form = document.getElementById(formId);
    if (!form) return;
    const aan = () => setGewijzigd(true);
    form.addEventListener("input", aan);
    form.addEventListener("change", aan);
    return () => {
      form.removeEventListener("input", aan);
      form.removeEventListener("change", aan);
    };
  }, [formId]);

  useEffect(() => {
    if (staat.ok) setGewijzigd(false);
  }, [staat]);

  useEffect(() => {
    // Ook het voorbeeld weet zo of er nog iets niet opgeslagen is (klik op een link daarin).
    if (gewijzigd) document.documentElement.dataset.nietOpgeslagen = "1";
    else delete document.documentElement.dataset.nietOpgeslagen;
    if (!gewijzigd) return;
    const waarschuw = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", waarschuw);
    return () => {
      removeEventListener("beforeunload", waarschuw);
      delete document.documentElement.dataset.nietOpgeslagen;
    };
  }, [gewijzigd]);

  const tekstStatus = !staat.ok && staat.melding
    ? staat.melding
    : gewijzigd
      ? "Niet opgeslagen wijzigingen"
      : staat.ok && staat.opgeslagen
        ? `${staat.melding ?? "Opgeslagen"} om ${tijd(staat.opgeslagen)}`
        : "Alles is opgeslagen";

  const bevestigd = !gewijzigd && staat.ok && Boolean(staat.opgeslagen);

  return (
    <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-4 z-20 mt-8">
      <div className="glas !bg-[var(--zwevend)] flex items-center justify-between gap-3 px-3 sm:px-4 py-2.5 sm:py-3">
        <p role="status" aria-live="polite" className="min-w-0">
        <span
          // Nieuwe sleutel na elke geslaagde opslag, zodat de puls opnieuw speelt.
          key={bevestigd ? staat.opgeslagen : "status"}
          className={`label min-w-0 !whitespace-normal leading-snug ${bevestigd ? "bevestigd" : ""}`}
          data-toon={!staat.ok && staat.melding ? "fout" : gewijzigd ? "let-op" : "goed"}
        >
          {bevestigd && (
            <svg viewBox="0 0 16 16" className="w-3 h-3 flex-none fill-none stroke-current stroke-2" aria-hidden="true">
              <path d="M3 8.5l3.2 3.2L13 5" pathLength={1} />
            </svg>
          )}
          {tekstStatus}
        </span>
        </p>
        <div className="flex items-center gap-3 shrink-0">
          {extra}
          <Knop label={label} />
        </div>
      </div>
    </div>
  );
}
