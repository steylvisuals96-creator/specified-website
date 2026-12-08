"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { CV_EXTENSIES, CV_MAX_BYTES, formSleutel, formulierMet, type Soort, type Veld } from "@/lib/formulieren";
import { useTaal } from "@/components/TaalContext";
import { lokaalPad } from "@/lib/taal";
import { useUi, useUiOverrides } from "@/components/UiContext";
import type { ui } from "@/lib/teksten";
import { meldKlik } from "@/lib/meting-client";

/**
 * Eén formulier voor sollicitatie, open sollicitatie, contact en aanvraag.
 * De velden komen uit lib/formulieren.ts; de server controleert ze opnieuw.
 * Zonder JavaScript blijft het formulier zichtbaar en zegt een regel eronder
 * hoe je ons anders bereikt.
 */
export default function Formulier({ soort, vacature }: { soort: Soort; vacature?: string }) {
  const taal = useTaal();
  const t = useUi().formulier;
  const { velden, knop, bedankt } = formulierMet(taal, soort, useUiOverrides());
  const id = useId();
  const gestart = useRef(0);
  const dankRef = useRef<HTMLDivElement>(null);
  const [bezig, setBezig] = useState(false);
  const [klaar, setKlaar] = useState(false);
  const [fout, setFout] = useState<{ tekst: string; veld?: string } | null>(null);

  useEffect(() => {
    gestart.current = Date.now();
  }, []);

  useEffect(() => {
    if (klaar) dankRef.current?.focus();
  }, [klaar]);

  async function verstuur(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (bezig) return;
    const form = e.currentTarget;
    const data = new FormData(form);

    const cv = data.get("cv");
    if (cv instanceof File && cv.size > 0) {
      if (!CV_EXTENSIES.some((x) => cv.name.toLowerCase().endsWith(x))) {
        return setFout({ tekst: t.cvType, veld: "cv" });
      }
      if (cv.size > CV_MAX_BYTES) return setFout({ tekst: t.cvGroot, veld: "cv" });
    }

    // Keuzelijsten zijn geen echte <select>: verplicht zijn hier zelf controleren.
    const leegVeld = velden.find((v) => v.type === "select" && v.verplicht && !data.get(v.naam));
    if (leegVeld) {
      setFout({ tekst: `${t.kiesEen} “${leegVeld.label}”.`, veld: leegVeld.naam });
      form.querySelector<HTMLElement>(`[data-keuze="${leegVeld.naam}"]`)?.focus();
      return;
    }

    data.set("soort", soort);
    data.set("taal", taal);
    data.set("gestart", String(gestart.current));
    data.set("pagina", window.location.pathname);
    if (vacature) data.set("vacature", vacature);
    // De zin die de bezoeker zag, als bewijs bij de toestemming.
    if (data.get("nieuws") === "ja") data.set("nieuws_tekst", t.nieuws);

    setBezig(true);
    setFout(null);
    try {
      const res = await fetch("/api/formulier", { method: "POST", body: data });
      const antwoord = await res.json().catch(() => null);
      if (res.ok && antwoord?.ok) {
        setKlaar(true);
        meldKlik("formulier_verstuurd");
        form.reset();
      } else {
        setFout({ tekst: antwoord?.fout || t.lukt, veld: antwoord?.veld });
        if (antwoord?.veld) {
          const el = form.elements.namedItem(antwoord.veld);
          const doel = el instanceof HTMLInputElement && el.type === "hidden" ? form.querySelector<HTMLElement>(`[data-keuze="${antwoord.veld}"]`) : (el as HTMLElement | null);
          doel?.focus();
        }
      }
    } catch {
      setFout({ tekst: t.verbinding });
    } finally {
      setBezig(false);
    }
  }

  if (klaar) {
    return (
      <div className="form__dank" role="status" tabIndex={-1} ref={dankRef}>
        <svg className="form__vink" viewBox="0 0 56 56" aria-hidden="true">
          <circle className="form__puls" cx="28" cy="28" r="26" />
          <circle cx="28" cy="28" r="26" />
          <path d="M17 29l7.5 7.5L40 21" pathLength={1} />
        </svg>
        <p className="form__dank-kop display display-m">{t.verstuurd}</p>
        <p className="lead">{bedankt}</p>
        <p className="meta">{t.bevestiging}</p>
      </div>
    );
  }

  return (
    <form className="form" onSubmit={verstuur}>
      <div className="form__velden">
        {velden.map((v) => (
          <VeldInvoer key={v.naam} soort={soort} v={v} id={`${id}-${v.naam}`} fout={fout?.veld === v.naam ? fout.tekst : undefined} t={t} />
        ))}
      </div>

      {/* Valkuil voor bots; mensen en schermlezers slaan dit over. */}
      <div className="form__val" aria-hidden="true">
        <label>
          {t.val}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <label className="form__akkoord">
        <input type="checkbox" name="akkoord" value="ja" required />
        <span data-bewerk="ui.formulier.akkoordVoor,ui.formulier.akkoordLink">
          {t.akkoordVoor}
          <Link href={lokaalPad(taal, "/privacy")} className="text-link">
            {t.akkoordLink}
          </Link>
          .
        </span>
      </label>

      {/* Optioneel en nooit vooraf aangevinkt: toestemming voor nieuws en vacatures. */}
      <label className="form__akkoord">
        <input type="checkbox" name="nieuws" value="ja" />
        <span data-bewerk="ui.formulier.nieuws">{t.nieuws}</span>
      </label>

      <div className="form__actie">
        <button type="submit" className="btn btn-primary" disabled={bezig} data-bewerk={formSleutel.knop(soort)}>
          {bezig ? t.bezig : knop}
        </button>
        <p className="form__melding" role="alert">
          {fout && !fout.veld ? fout.tekst : fout?.veld === "akkoord" ? fout.tekst : ""}
        </p>
      </div>
      <noscript>
        <p className="meta">{t.noscript}</p>
      </noscript>
    </form>
  );
}

function VeldInvoer({ v, soort, id, fout, t }: { v: Veld & { namen?: string[] }; soort: Soort; id: string; fout?: string; t: ReturnType<typeof ui>["formulier"] }) {
  const beschrijving = [v.hint ? `${id}-hint` : "", fout ? `${id}-fout` : ""].filter(Boolean).join(" ") || undefined;
  const gedeeld = {
    id,
    name: v.naam,
    required: v.verplicht,
    "aria-invalid": fout ? true : undefined,
    "aria-describedby": beschrijving,
  };

  return (
    <div className="form__veld" data-half={v.half || undefined}>
      <label htmlFor={id} data-bewerk={formSleutel.veld(soort, v.naam)}>
        {v.label}
        {!v.verplicht && (
          <span className="form__optioneel" data-bewerk="ui.formulier.optioneel">
            {t.optioneel}
          </span>
        )}
      </label>
      {v.type === "textarea" ? (
        <textarea {...gedeeld} rows={5} maxLength={v.max} />
      ) : v.type === "select" ? (
        <Keuzelijst
          id={id}
          naam={v.naam}
          opties={v.opties ?? []}
          namen={(v.opties ?? []).map((o, i) => v.namen?.[i] ?? o)}
          leeg={t.kies}
          fout={Boolean(fout)}
          beschrijving={beschrijving}
          bewerk={["ui.formulier.kies", ...(v.opties ?? []).map((_, i) => formSleutel.keuze(v.naam, i))].join(",")}
        />
      ) : v.type === "file" ? (
        <input {...gedeeld} type="file" accept={[...CV_EXTENSIES, "application/pdf"].join(",")} />
      ) : (
        // Een link als gewoon tekstveld: de browser keurt "linkedin.com/in/naam" anders af en
        // blokkeert dan de hele sollicitatie. De server vult https:// aan.
        <input
          {...gedeeld}
          {...(v.type === "url" ? { type: "text", inputMode: "url" as const, autoCapitalize: "none", spellCheck: false } : { type: v.type })}
          autoComplete={v.autocomplete}
          maxLength={v.max}
        />
      )}
      {v.hint && (
        <p className="form__hint" id={`${id}-hint`} data-bewerk={formSleutel.hint(v.naam)}>
          {v.hint}
        </p>
      )}
      {fout && (
        <p className="form__fout" id={`${id}-fout`} role="alert">
          {fout}
        </p>
      )}
    </div>
  );
}

/**
 * Keuzelijst in de huisstijl. Een gewone <select> opent een menu van het
 * besturingssysteem dat niet te stylen is. Dit is een combobox volgens het
 * ARIA-patroon: pijltjes, Home/End, Enter/spatie, Escape en typen op de
 * eerste letter. De waarde gaat mee via een verborgen veld; verplicht zijn
 * controleert verstuur() (en de server).
 */
function Keuzelijst({ id, naam, opties, namen, leeg, fout, beschrijving, bewerk }: { id: string; naam: string; opties: string[]; namen: string[]; leeg: string; fout?: boolean; beschrijving?: string; bewerk: string }) {
  const [waarde, setWaarde] = useState("");
  const [open, setOpen] = useState(false);
  const [actief, setActief] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const knop = useRef<HTMLButtonElement>(null);
  const lijstId = `${id}-lijst`;

  useEffect(() => {
    if (!open) return;
    const buiten = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", buiten);
    return () => document.removeEventListener("pointerdown", buiten);
  }, [open]);

  function openen(index = Math.max(0, opties.indexOf(waarde))) {
    setActief(index);
    setOpen(true);
  }
  function kies(i: number) {
    setWaarde(opties[i]);
    setOpen(false);
    knop.current?.focus();
  }
  function toets(e: React.KeyboardEvent) {
    const laatste = opties.length - 1;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return openen();
      setActief((a) => (e.key === "ArrowDown" ? Math.min(laatste, a + 1) : Math.max(0, a - 1)));
    } else if (e.key === "Home" || e.key === "End") {
      if (!open) return;
      e.preventDefault();
      setActief(e.key === "Home" ? 0 : laatste);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open) kies(actief);
      else openen();
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      const i = namen.findIndex((n) => n.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) {
        if (open) setActief(i);
        else setWaarde(opties[i]);
      }
    }
  }

  const gekozen = opties.indexOf(waarde);
  return (
    <div className="keuze" ref={wrap} data-open={open || undefined}>
      <input type="hidden" name={naam} value={waarde} />
      <button
        ref={knop}
        type="button"
        id={id}
        className="keuze__knop"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={lijstId}
        aria-activedescendant={open ? `${id}-optie-${actief}` : undefined}
        aria-invalid={fout || undefined}
        aria-describedby={beschrijving}
        data-keuze={naam}
        data-leeg={gekozen < 0 || undefined}
        data-bewerk={bewerk}
        onClick={() => (open ? setOpen(false) : openen())}
        onKeyDown={toets}
      >
        <span>{gekozen < 0 ? leeg : namen[gekozen]}</span>
        <svg className="keuze__pijl" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3.5 6l4.5 4.5L12.5 6" />
        </svg>
      </button>
      <ul className="keuze__lijst" id={lijstId} role="listbox" tabIndex={-1} hidden={!open}>
        {opties.map((o, i) => (
          <li
            key={o}
            id={`${id}-optie-${i}`}
            role="option"
            aria-selected={o === waarde}
            data-actief={i === actief || undefined}
            onPointerMove={() => setActief(i)}
            onClick={() => kies(i)}
          >
            {namen[i]}
            <svg className="keuze__vink" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 8.5l3.2 3.2L13 5" />
            </svg>
          </li>
        ))}
      </ul>
    </div>
  );
}
