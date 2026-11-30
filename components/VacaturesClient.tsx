"use client";

/// <reference types="react/canary" />
import { ViewTransition } from "react";

import Link from "next/link";
import { useState } from "react";
import { useTaal } from "@/components/TaalContext";
import { lokaalPad } from "@/lib/taal";
import { versheid } from "@/lib/teksten";
import { useUi, UiTekst } from "@/components/UiContext";

export type VacatureRij = {
  slug: string;
  titel: string;
  vakgebied: string;
  locatie: string;
  uren: string;
  ervaring: string;
  ingevuld: boolean;
  dagen?: number;
};

const ALLE = "__alle";



/**
 * De vacaturelijst met één filter op vakgebied (Specified vroeg geen filters
 * op regio en uren). Elke rij is een link naar de pagina van de vacature.
 */
export default function VacaturesClient({ vacatures }: { vacatures: VacatureRij[] }) {
  const taal = useTaal();
  const t = useUi().jobs;
  const vakgebieden = Array.from(new Set(vacatures.map((v) => v.vakgebied).filter(Boolean)));
  const [actief, setActief] = useState(ALLE);
  const zichtbaar = vacatures.filter((v) => actief === ALLE || v.vakgebied === actief);
  // De kolom "dagen online" bestaat alleen als minstens één open vacature er iets in zet.
  // Over de hele lijst bekeken, zodat de kolommen niet verspringen bij het filteren.
  const metVers = vacatures.some((v) => !v.ingevuld && versheid(v.dagen, taal));

  return (
    <>
      {/* Eén optie kan niets filteren; dan tonen we de filter niet. */}
      {vakgebieden.length > 1 && (
        <fieldset className="filter">
          <legend data-bewerk="ui.jobs.vakgebied">{t.vakgebied}</legend>
          <div className="filter__knoppen">
            {[ALLE, ...vakgebieden].map((w) => (
              <button key={w} type="button" aria-pressed={actief === w} onClick={() => setActief(w)} data-bewerk={w === ALLE ? "ui.jobs.alleFilter" : undefined}>
                {w === ALLE ? t.alleFilter : w}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <p className="sr-only" role="status">
        {t.getoond(zichtbaar.length, zichtbaar.filter((v) => v.ingevuld).length)}
      </p>

      {zichtbaar.length === 0 ? (
        <p className="lead jobs__leeg" data-bewerk="ui.jobs.geenInVakgebied">
          {t.geenInVakgebied}
        </p>
      ) : (
        <ul className="jobs__lijst" data-vers={metVers || undefined}>
          {zichtbaar.map((v) => {
            const vers = v.ingevuld ? null : versheid(v.dagen, taal);
            return (
              <li key={v.slug}>
                <Link href={lokaalPad(taal, `/vacatures/${v.slug}`)} className="jobs__rij" data-ingevuld={v.ingevuld || undefined}>
                  {metVers && (
                    <span className="jobs__vers" data-leeg={!vers}>
                      {vers && (
                        <>
                          <span className="jobs__getal display">{vers.getalSleutel ? <UiTekst k={vers.getalSleutel} /> : vers.getal}</span>
                          <span className="jobs__vers-label">
                            <UiTekst k={vers.labelSleutel} />
                          </span>
                        </>
                      )}
                    </span>
                  )}
                  <span className="jobs__kopcel">
                    <ViewTransition name={`vacature-${v.slug}`} share="titel-groei" default="none">
                      <span className="jobs__titel">{v.titel}</span>
                    </ViewTransition>
                    {v.ingevuld && (
                      <span className="jobs__ingevuld" data-bewerk="ui.jobs.ingevuld">
                        {t.ingevuld}
                      </span>
                    )}
                  </span>
                  <span className="jobs__meta">{v.locatie}</span>
                  <span className="jobs__meta">{v.vakgebied}</span>
                  <span className="jobs__meta">{v.ervaring}</span>
                  <span className="jobs__meta">{v.uren}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
