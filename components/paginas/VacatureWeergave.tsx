/// <reference types="react/canary" />
import { ViewTransition } from "react";
import Link from "next/link";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import Formulier from "@/components/Formulier";
import { FaqVerwijzing } from "@/components/paginas/Weergaven";
import type { FooterGegevens } from "@/components/Pagina";
import { datumVoluit, type Vacature } from "@/lib/vacatures";
import { lokaalPad, type Taal } from "@/lib/taal";
import { ui } from "@/lib/teksten";
import { UiTekst } from "@/components/UiContext";

/**
 * De pagina van één vacature, als weergave: de echte pagina en het live
 * voorbeeld in het beheer gebruiken dezelfde. data-bewerk draagt de namen van
 * de velden in het vacatureformulier van het beheer, zodat het voorbeeld
 * meescrollt naar wat de redactie aanpast.
 */
function Punten({ kop, punten, veld }: { kop: React.ReactNode; punten: string[]; veld: string }) {
  if (punten.length === 0) return null;
  return (
    <section className="vacature__deel" data-bewerk={veld}>
      <h2 className="vacature__deelkop">{kop}</h2>
      <ul className="vacature__punten">
        {punten.map((p, i) => (
          <li key={`${i}-${p}`}>{p}</li>
        ))}
      </ul>
    </section>
  );
}

export default function VacatureWeergave({ v, footer, voorKop, taal = "nl" }: { v: Vacature; footer?: FooterGegevens; voorKop?: React.ReactNode; taal?: Taal }) {
  const u = ui(taal).vacature;
  const p = (pad: string) => lokaalPad(taal, pad);
  const feiten: [React.ReactNode, string, string][] = (
    [
      [<UiTekst key="vakgebied" k="vacature.vakgebied" />, v.vakgebied, "vakgebied"],
      [<UiTekst key="locatie" k="vacature.locatie" />, v.locatie, "locatie"],
      [<UiTekst key="uren" k="vacature.uren" />, v.uren, "uren"],
      [<UiTekst key="ervaring" k="vacature.ervaring" />, v.ervaring, "ervaring"],
      [<UiTekst key="opleiding" k="vacature.opleiding" />, v.opleiding, "opleiding"],
      [<UiTekst key="talen" k="vacature.talen" />, v.talen.join(", "), "talen"],
      [<UiTekst key="geplaatst_op" k="vacature.geplaatst" />, datumVoluit(v.geplaatst, taal), "geplaatst_op"],
    ] as [React.ReactNode, string, string][]
  ).filter(([, w]) => w);

  return (
    <>
      {voorKop}
      <Nav />
      <main id="inhoud" className="pagina">
        <div className="wrap">
          <Link href={p("/vacatures")} className="text-link vacature__terug">
            <UiTekst k="vacature.alle" />
          </Link>
          <header className="vacature__kop">
            {v.ingevuld && (
              <p className="vacature__status" data-bewerk="status,ui.vacature.isIngevuld">
                <UiTekst k="vacature.isIngevuld" />
              </p>
            )}
            <ViewTransition name={`vacature-${v.slug}`} share="titel-groei" default="none">
              <h1 className="display display-l" data-bewerk="titel">
                {v.titel}
              </h1>
            </ViewTransition>
            {/* Op smalle schermen staat de kenmerkenkaart (met haar knop) pas onder de tekst. */}
            {!v.ingevuld && (
              <a href="#solliciteer" className="btn btn-primary vacature__kopknop" data-bewerk="ui.vacature.solliciteer">
                <UiTekst k="vacature.solliciteer" />
              </a>
            )}
          </header>

          <div className="vacature__grid">
            <div className="vacature__tekst">
              {v.beschrijving.length > 0 && (
                <section className="vacature__deel" data-bewerk="beschrijving">
                  {v.beschrijving.map((a, i) => (
                    <p key={i}>{a}</p>
                  ))}
                </section>
              )}
              <Punten kop={<UiTekst k="vacature.profiel" />} punten={v.profiel} veld="vereisten" />
              <Punten kop={<UiTekst k="vacature.niceToHave" />} punten={v.niceToHave} veld="nice_to_have" />
              <Punten kop={<UiTekst k="vacature.aanbod" />} punten={v.aanbod} veld="aanbod" />
            </div>

            <aside className="vacature__kaart" aria-label={u.kenmerken} data-bewerk="contract,status,zichtbaar">
              <dl>
                {feiten.map(([l, w, veld]) => (
                  <div key={veld} data-bewerk={veld}>
                    <dt>{l}</dt>
                    <dd>{w}</dd>
                  </div>
                ))}
              </dl>
              {v.ingevuld ? (
                <Link href={p("/vacatures")} className="btn btn-secondary" data-bewerk="ui.vacature.bekijkOpen">
                  <UiTekst k="vacature.bekijkOpen" />
                </Link>
              ) : (
                <a href="#solliciteer" className="btn btn-primary" data-bewerk="ui.vacature.solliciteer">
                  <UiTekst k="vacature.solliciteer" />
                </a>
              )}
            </aside>
          </div>
        </div>

        <section className="blok" id="solliciteer">
          <div className="wrap blok__grid">
            {v.ingevuld ? (
              <>
                <h2 className="display display-m blok__kop" data-bewerk="ui.vacature.teLaat"><UiTekst k="vacature.teLaat" /></h2>
                <div className="blok__inhoud">
                  <p className="blok__tekst" data-bewerk="ui.vacature.teLaatTekst"><UiTekst k="vacature.teLaatTekst" /></p>
                  <Link href={p("/open-sollicitatie")} className="btn btn-primary" data-bewerk="ui.vacature.open">
                    <UiTekst k="vacature.open" />
                  </Link>
                </div>
              </>
            ) : (
              <>
                <h2 className="display display-m blok__kop" data-bewerk="ui.vacature.solliciteer"><UiTekst k="vacature.solliciteer" /></h2>
                <div className="blok__inhoud">
                  <p className="blok__tekst">{u.jeSolliciteert(v.titel)}</p>
                  <Formulier soort="sollicitatie" vacature={v.titel} />
                  <FaqVerwijzing doel="engineers" taal={taal} />
                </div>
              </>
            )}
          </div>
        </section>
      </main>
      <Footer linkedin={footer?.linkedin} footerTekst={footer?.footerTekst} />
    </>
  );
}
