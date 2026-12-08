import Link from "next/link";
import Paginakop from "@/components/Paginakop";
import RolCijfer from "@/components/RolCijfer";
import { ontbreekt, wanneer, type Artikel, type Vacature } from "@/lib/data";
import { WEBSITE_URL } from "@/lib/website";

/**
 * Weergave van het overzicht, los van het ophalen (app/(beheer)/page.tsx), zodat de opbouw ook
 * met voorbeeldgegevens te bekijken is. Opbouw zoals de dashboardkit: één groot cijfer met staafjes,
 * "Vraagt aandacht" ernaast, daaronder de vacatures en de laatste wijzigingen.
 */

const TZ = "Europe/Brussels";
const VELDEN = 5;
/** Plaats in de rij en wachttijd voor de entree-animaties. */
const rij = (i: number, na = 0) => ({ "--i": i, "--na": `${na}ms` }) as React.CSSProperties;
const kortDatum = (d: Date) => d.toLocaleDateString("nl-BE", { day: "numeric", month: "short", timeZone: TZ });

const TABEL: Record<string, string> = { vacatures: "Vacature", blog: "Artikel", team: "Teamlid", media: "Beeld", pagina_inhoud: "Pagina", seizoensthema: "Seizoensthema", profielen: "Gebruiker", revisies: "Revisie", revisie_reacties: "Reactie op revisie" };
const ACTIE: Record<string, string> = { nieuw: "toegevoegd", gewijzigd: "gewijzigd", verwijderd: "verwijderd" };

export type Aandacht = { soort: string; titel: string; reden: string; href: string; actie: string };
export type Logregel = { id: number; tabel: string; actie: string; titel: string; wanneer: string; door: string | null };

export type OverzichtGegevens = {
  naam: string;
  groet: string;
  beheerder: boolean;
  /** Bezoekers van de laatste 7 dagen (alleen voor beheerders, anders null). */
  bezoekersWeek?: number | null;
  dagenTerug: number;
  open: Vacature[];
  onvolledig: number;
  online: number;
  concepten: number;
  blog: Artikel[];
  aandacht: Aandacht[];
  staven: { dag: Date; n: number }[];
  log: Logregel[];
  namen: Map<string, string>;
};

export default function OverzichtWeergave({ naam, groet, beheerder, bezoekersWeek = null, dagenTerug: DAGEN, open, onvolledig: onvolledigN, online: onlineN, concepten: conceptenN, blog, aandacht, staven, log, namen }: OverzichtGegevens) {
  const totaal = staven.reduce((t, x) => t + x.n, 0);
  const hoogste = Math.max(1, ...staven.map((x) => x.n));
  const vandaagN = staven[staven.length - 1]?.n ?? 0;
  const dagen = staven.map((x) => x.dag);

  const voornaam = naam.split(" ")[0];
  const datum = new Date().toLocaleDateString("nl-BE", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });

  const kerncijfers = [
    ...(beheerder && bezoekersWeek !== null ? [{ label: "Bezoekers deze week", waarde: bezoekersWeek, href: "/statistieken?periode=7d" }] : []),
    { label: "Open vacatures", waarde: open.length, href: "/vacatures?toon=site" },
    { label: "Aan te vullen", waarde: onvolledigN, href: "/vacatures?toon=site" },
    { label: "Artikels online", waarde: onlineN, href: "/blog" },
    { label: "Concepten", waarde: conceptenN, href: "/blog" },
  ];

  return (
    <>
      <Paginakop
        titel={groet}
        accent={voornaam}
        vul={open.length ? 70 : 10}
        uitleg={
          <>
            {datum.charAt(0).toUpperCase() + datum.slice(1)}. Wat er nu op de website van Specified staat, en wat nog aandacht vraagt.
          </>
        }
      >
        <a href={WEBSITE_URL} target="_blank" rel="noopener noreferrer" className="knop knop-stil">
          Bekijk de site
        </a>
        <Link href="/vacatures/nieuw" className="knop">
          Nieuwe vacature
        </Link>
      </Paginakop>

      <div className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        {/* Het grote cijfer: activiteit (beheerder) of open vacatures (klant) */}
        <section className="paneel blad flex flex-col opkomst" style={rij(0)} aria-labelledby="activiteit-kop">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p id="activiteit-kop" className="sectienaam">
                {beheerder ? `Wijzigingen in het beheer, laatste ${DAGEN} dagen` : "Open vacatures op de website"}
              </p>
              <p className="cijfer-groot text-[clamp(4rem,8vw,6rem)] mt-3">
                <RolCijfer waarde={beheerder ? totaal : open.length} />
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-[var(--stil)]">
                {beheerder ? (
                  <>
                    <span className="label" data-toon={vandaagN ? "goed" : undefined}>
                      {vandaagN} vandaag
                    </span>
                    door het hele team
                  </>
                ) : (
                  <span className="label" data-toon={onvolledigN ? "let-op" : "goed"}>
                    {onvolledigN ? `${onvolledigN} nog aan te vullen` : "alles volledig ingevuld"}
                  </span>
                )}
              </p>
            </div>
            {beheerder && (
              <Link href="/logboek" className="tekstknop shrink-0">
                Logboek
              </Link>
            )}
          </div>

          {beheerder && (
            <figure className="mt-6 flex-1 flex flex-col min-h-[150px]" aria-label={`${totaal} wijzigingen in ${DAGEN} dagen, ${vandaagN} vandaag`}>
              <div className="staven flex-1 flex items-end gap-[3px] min-h-[120px]" role="presentation">
                {staven.map((x, i) => {
                  const laatste = i === staven.length - 1;
                  return (
                    <span
                      key={i}
                      title={`${kortDatum(x.dag)}: ${x.n} ${x.n === 1 ? "wijziging" : "wijzigingen"}`}
                      className={`flex-1 min-w-0 transition-colors ${laatste ? "bg-[var(--accent)]" : x.n ? "bg-[var(--streep)] hover:bg-[var(--stil)]" : "bg-[var(--lijn)]"}`}
                      style={{ height: x.n ? `${Math.max(6, (x.n / hoogste) * 100)}%` : "2px" }}
                    />
                  );
                })}
              </div>
              <figcaption className="mt-2 flex justify-between text-[12px] text-[var(--zwak)] cijfer">
                <span>{kortDatum(dagen[0])}</span>
                <span>vandaag</span>
              </figcaption>
            </figure>
          )}

          <div className={beheerder ? "h-6" : "grow min-h-6"} aria-hidden="true" />
          <dl className={`grid grid-cols-2 gap-x-4 border-t border-[var(--lijn)] ${kerncijfers.length > 4 ? "sm:grid-cols-3 xl:grid-cols-5" : "sm:grid-cols-4"}`}>
            {kerncijfers.map((k, i) => (
              <div key={k.label} className="pt-4">
                <Link href={k.href} className="group block">
                  <dt className="text-[12.5px] text-[var(--stil)] group-hover:text-[var(--tekst)] transition-colors">{k.label}</dt>
                  <dd className="text-[22px] font-semibold cijfer mt-0.5">
                    <RolCijfer waarde={k.waarde} na={160 + i * 40} />
                  </dd>
                </Link>
              </div>
            ))}
          </dl>
        </section>

        {/* Vraagt aandacht */}
        <section className="paneel flex flex-col opkomst" style={rij(1)} aria-labelledby="aandacht-kop">
          <div className="flex items-center gap-2.5 mb-4">
            <h2 id="aandacht-kop" className="text-[30px]">
              Vraagt aandacht
            </h2>
            {aandacht.length > 0 && (
              <span className="teller" data-toon="let-op">
                {aandacht.length}
              </span>
            )}
          </div>
          {aandacht.length === 0 ? (
            <p className="stil">Niets dringends. Alles wat online staat, is volledig.</p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {aandacht.slice(0, 6).map((a, i) => (
                <li key={a.href} style={rij(i, 120)} className="opkomst flex items-center gap-3 p-3 border border-[var(--lijn)] hover:border-[var(--streep)] transition-colors rounded-[var(--r)] bg-[var(--vlak)]">
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] text-[var(--zwak)]">{a.soort}</p>
                    <p className="text-[14px] font-medium truncate">{a.titel}</p>
                    <p className="text-[12.5px] text-[var(--stil)] truncate">{a.reden}</p>
                  </div>
                  <Link href={a.href} className="knop knop-stil knop-klein shrink-0">
                    {a.actie}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {aandacht.length > 6 && <p className="text-[13px] zwak mt-3">En nog {aandacht.length - 6} andere.</p>}
        </section>
      </div>

      <div className="grid gap-4 mt-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section className="paneel opkomst" style={rij(2)} aria-labelledby="vacatures-kop">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <h2 id="vacatures-kop" className="text-[30px]">
              Vacatures op de site
            </h2>
            <Link href="/vacatures" className="tekstknop shrink-0 whitespace-nowrap">
              Alle vacatures
            </Link>
          </div>
          {open.length === 0 ? (
            <p className="stil">Er staan geen open vacatures online.</p>
          ) : (
            <div className="tabel-schuif">
              <table className="tabel">
                <thead>
                  <tr>
                    <th>Vacature</th>
                    <th className="hidden sm:table-cell">Vakgebied</th>
                    <th>Ingevuld</th>
                  </tr>
                </thead>
                <tbody>
                  {open.slice(0, 8).map((v, r) => {
                    const mist = ontbreekt(v);
                    const klaar = VELDEN - mist.length;
                    return (
                      <tr key={v.id} className="opkomst" style={rij(r, 90)}>
                        <td className="max-w-[320px]">
                          <Link href={`/vacatures/${v.id}`} className="rij-link block truncate">
                            {v.titel}
                          </Link>
                        </td>
                        <td className="hidden sm:table-cell text-[13.5px] text-[var(--stil)] whitespace-nowrap">{v.vakgebied}</td>
                        <td>
                          <div className="flex items-center gap-3">
                            <span className="flex gap-[3px]" role="img" aria-label={`${klaar} van ${VELDEN} onderdelen ingevuld`}>
                              {Array.from({ length: VELDEN }, (_, i) => (
                                <span
                                  key={i}
                                  style={{ "--i": r, "--s": i } as React.CSSProperties}
                                  className={`w-4 h-[7px] ${i < klaar ? `vul-segment ${mist.length ? "bg-[var(--stil)]" : "bg-[var(--accent)]"}` : "bg-[var(--lijn)]"}`}
                                />
                              ))}
                            </span>
                            <span className="label" data-toon={mist.length ? "let-op" : "goed"} title={mist.length ? `Mist ${mist.join(", ")}` : undefined}>
                              {mist.length ? `mist ${mist.length}` : "volledig"}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="paneel opkomst" style={rij(3)} aria-labelledby="recent-kop">
          <h2 id="recent-kop" className="text-[30px] mb-4">
            {beheerder ? "Laatste wijzigingen" : "Blog"}
          </h2>
          {beheerder ? (
            log.length === 0 ? (
              <p className="stil">Nog geen wijzigingen via het beheer.</p>
            ) : (
              <ul className="flex flex-col">
                {log.map((w, i) => (
                  <li key={w.id} style={rij(i, 160)} className="opkomst text-[14px] py-2.5 border-t border-[var(--lijn)] first:border-0 first:pt-0">
                    <span className="font-medium">{TABEL[w.tabel] ?? w.tabel}</span> {ACTIE[w.actie]}
                    {w.titel && <span className="stil">: {w.titel}</span>}
                    <span className="block text-[12.5px] zwak">
                      {namen.get(w.door ?? "") ?? "Iemand"}, {wanneer(w.wanneer)}
                    </span>
                  </li>
                ))}
              </ul>
            )
          ) : blog.length === 0 ? (
            <p className="stil">Nog geen artikels.</p>
          ) : (
            <ul className="flex flex-col">
              {blog.slice(0, 5).map((a, i) => (
                <li key={a.id} style={rij(i, 160)} className="opkomst py-2.5 border-t border-[var(--lijn)] first:border-0 first:pt-0 flex items-center justify-between gap-3">
                  <Link href={`/blog/${a.id}`} className="rij-link truncate">
                    {a.titel}
                  </Link>
                  <span className="label shrink-0" data-toon={a.status === "concept" ? "let-op" : "goed"}>
                    {a.status === "concept" ? "Concept" : "Online"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
