import type { Metadata } from "next";
import Link from "next/link";
import Paginakop from "@/components/Paginakop";
import SeoBeslissen from "@/components/SeoBeslissen";
import { SeoRondeStarten, SeoVerbindingControleren } from "@/components/SeoActies";
import { wanneer } from "@/lib/data";
import { seoConfig, type Rapport } from "@/lib/seo/config";
import { vereisBeheerder, zietTechniek } from "@/lib/sessie";
import { supabaseServer } from "@/lib/supabase/server";
import { r2Ingesteld } from "@/lib/r2";
import { weekStart } from "@/lib/seo/onderzoek";

export const metadata: Metadata = { title: "SEO-bot" };
export const maxDuration = 300;

type Voorstel = {
  id: string;
  pad: string;
  titel: string;
  beschrijving: string;
  vorige_titel: string;
  vorige_beschrijving: string;
  reden: string;
  status: "open" | "toegepast" | "ingehaald" | "verworpen";
  besloten_door: string | null;
};

const statusTekst = {
  open: "Te beoordelen",
  toegepast: "Toegepast",
  ingehaald: "Ingehaald",
  verworpen: "Verworpen",
};
const meldingen = {
  toepassen: "De nieuwe metadata is toegepast.",
  verwerpen: "Het voorstel is verworpen.",
  ingehaald: "Dit voorstel was al behandeld of is ingehaald door een recentere wijziging.",
  fout: "Het voorstel kon niet worden opgeslagen. Probeer het opnieuw.",
  "run-klaar": "De handmatige ronde is afgerond. Het verslag staat bij SEO-rondes.",
  "run-mislukt": "De ronde is mislukt. Bekijk het verslag als de ronde kon worden geregistreerd.",
  "run-uit": "De SEO-bot staat op pauze.",
  "run-config": "De ronde kon niet starten. Controleer de instellingen en toegang tot AI Gateway.",
  "run-dubbel": "Er is deze week al een SEO-ronde gestart.",
  "run-bevestig": "Bevestig het AI-verbruik om de ronde te starten.",
};
const geheel = new Intl.NumberFormat("nl-BE");
const decimaal = new Intl.NumberFormat("nl-BE", { maximumFractionDigits: 1 });
const procent = new Intl.NumberFormat("nl-BE", { style: "percent", maximumFractionDigits: 1 });

function rondeStatus(status: string, gestart: string, nu: Date) {
  if (status === "klaar") return "Afgerond";
  if (status === "mislukt") return "Mislukt";
  return nu.getTime() - Date.parse(gestart) > 6 * 60_000 ? "Afgebroken" : "Bezig";
}

export default async function Seo({ searchParams }: { searchParams: Promise<{ melding?: string }> }) {
  const techniek = zietTechniek(await vereisBeheerder());
  const { melding } = await searchParams;
  const config = seoConfig();
  const sb = await supabaseServer();
  const { data, error } = await sb.from("seo_runs")
    .select("id, week, gestart, status, artikel_id, rapport, seo_voorstellen(id, pad, titel, beschrijving, vorige_titel, vorige_beschrijving, reden, status, besloten_door)")
    .order("week", { ascending: false }).limit(8);
  const feedback = melding && Object.hasOwn(meldingen, melding) ? meldingen[melding as keyof typeof meldingen] : null;
  const nu = new Date();
  const rondes = data ?? [];
  const laatste = rondes[0];
  const dezeWeek = laatste?.week === weekStart(nu);
  const open = rondes.reduce((totaal, ronde) => totaal + ronde.seo_voorstellen.filter((v) => v.status === "open").length, 0);
  const planning = !config.actief ? "Gepauzeerd"
    : config.kanStarten && config.planning ? "Wekelijks ingepland"
      : "Koppelingen ontbreken";
  const gepland = config.actief && config.kanStarten && config.planning;
  const kanStarten = config.actief && config.kanStarten && !dezeWeek && !error;
  const koppelingen = [
    { naam: "Publieke website", ingesteld: Boolean(config.site), uitleg: config.site ?? "Stel SEO_SITE_URL in zodra de nieuwe site publiek staat." },
    { naam: "Google Search Console", ingesteld: Boolean(config.google), uitleg: config.google ? "Controleer de leestoegang hieronder." : "Stel de property en het Google-serviceaccount in." },
    { naam: "Vercel AI Gateway", ingesteld: config.gateway, uitleg: "Voor vakonderzoek en blogconcepten." },
    { naam: "Supabase", ingesteld: config.opslag, uitleg: "Voor rapporten, voorstellen en concepten." },
    { naam: "Vercel Cron", ingesteld: config.planning, uitleg: "Voor de wekelijkse planning. Stel CRON_SECRET in Vercel in." },
  ];

  return (
    <>
      <Paginakop titel="SEO-bot" uitleg="Volg zoekkansen op, beoordeel metadatavoorstellen en open de blogconcepten uit het vakonderzoek." />
      {feedback && <p role="status" className="melding-in mb-6 rounded-[var(--r)] border border-[var(--lijn)] px-4 py-3 text-sm">{feedback}</p>}

      <dl className="glas mb-6 grid divide-y divide-[var(--lijn)] md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="px-5 py-4">
          <dt className="stil text-sm">Automatisering</dt>
          <dd className="mt-1 text-lg font-semibold">{planning}</dd>
          <dd className="stil mt-1 text-sm">{gepland ? "Maandag om 8 uur in de winter en 9 uur in de zomer." : "Er worden geen rondes automatisch gestart."}</dd>
        </div>
        <div className="px-5 py-4">
          <dt className="stil text-sm">Laatste ronde</dt>
          <dd className="mt-1 text-lg font-semibold">{laatste ? rondeStatus(laatste.status, laatste.gestart, nu) : error ? "Onbeschikbaar" : "Nog geen ronde"}</dd>
          {laatste && <dd className="stil mt-1 text-sm">{wanneer(laatste.gestart)}</dd>}
        </div>
        <div className="px-5 py-4">
          <dt className="stil text-sm">Voorstellen te beoordelen</dt>
          <dd className="mt-1 text-lg font-semibold tabular-nums">{error ? "Onbeschikbaar" : geheel.format(open)}</dd>
          <dd className="stil mt-1 text-sm">{open > 0 ? <a href="#seo-rondes" className="tekstknop">Bekijk de verslagen</a> : "In de laatste acht rondes"}</dd>
        </div>
      </dl>

      <div className={techniek ? "grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)]" : undefined}>
        <section aria-labelledby="seo-rondes" className="min-w-0">
          <h2 id="seo-rondes" className="text-xl font-semibold mb-3">SEO-rondes</h2>
          {error ? (
            <p role="status" className="stil">De SEO-rondes zijn niet beschikbaar.{techniek && " Controleer of de SEO-migratie is uitgevoerd in Supabase."}</p>
          ) : !rondes.length ? (
            <div className="glas px-5 py-7 md:px-7">
              <h3 className="font-semibold">Het eerste verslag is er nog niet</h3>
              <p className="stil mt-2 max-w-[58ch] text-sm">
                Na een ronde vind je hier de zoekkansen, de geraadpleegde vakbronnen en eventuele voorstellen.
              </p>
              {techniek && <a className="tekstknop mt-4 inline-block text-sm" href="#seo-koppelingen">Bekijk de instellingen</a>}
            </div>
          ) : (
            <div className="glas px-5 md:px-7 divide-y divide-[var(--lijn)]">
              {rondes.map((run, i) => {
                const rapport = run.rapport as Rapport;
                const status = rondeStatus(run.status, run.gestart, nu);
                return (
                  <details key={run.id} className="opkomst py-4" style={{ "--i": i } as React.CSSProperties} open={i === 0 || run.seo_voorstellen.some((v) => v.status === "open")}>
                    <summary className="cursor-pointer font-medium">
                      <span className="ml-2">{wanneer(run.gestart)}</span>
                      <span className="label ml-3" data-toon={run.status === "klaar" ? "goed" : "let-op"}>{status}</span>
                    </summary>
                    <div className="space-y-5 pt-4 pb-2">
                      {rapport.gestartVia && <p className="stil text-sm">{rapport.gestartVia === "beheer" ? "Handmatig gestart" : "Gestart via de wekelijkse planning"}</p>}
                      {run.status === "klaar" && !run.artikel_id && !run.seo_voorstellen.length && !rapport.signalen?.length &&
                        <p className="stil text-sm">Deze ronde leverde geen zoekkansen, voorstellen of blogconcept op.</p>}
                      {run.status === "bezig" && <a className="tekstknop text-sm" href="/seo">Vernieuw het verslag</a>}
                      {run.artikel_id && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <Link className="tekstknop" href={`/blog/${run.artikel_id}`}>Open het artikel</Link>
                          {rapport.cover && <span className="stil text-sm">Met AI-cover</span>}
                        </div>
                      )}
                      {techniek && !!rapport.meldingen?.length && <ul className="list-disc pl-5 space-y-1 stil text-sm">
                        {rapport.meldingen.map((tekst) => <li key={tekst}>{tekst}</li>)}
                      </ul>}
                      {!!rapport.signalen?.length && (
                        <div className="tabel-schuif">
                          <table className="tabel min-w-[500px]">
                            <caption className="text-left mb-2 font-medium">
                              Zoekkansen uit Google Search Console {rapport.periode && <span className="stil text-sm">({rapport.periode.start} t/m {rapport.periode.einde})</span>}
                            </caption>
                            <thead><tr><th>Zoekterm en pagina</th><th>Vertoningen</th><th>Klikken</th><th>CTR</th><th>Positie</th></tr></thead>
                            <tbody>
                              {rapport.signalen.map((s) => (
                                <tr key={s.pad}>
                                  <td>{s.zoekterm}<span className="stil block">{s.pad}</span></td>
                                  <td>{geheel.format(s.vertoningen)}</td><td>{geheel.format(s.klikken)}</td>
                                  <td>{procent.format(s.ctr)}</td><td>{decimaal.format(s.positie)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {run.seo_voorstellen.length > 0 && <div className="space-y-5">
                        <h3 className="font-semibold">Metadatavoorstellen</h3>
                        {(run.seo_voorstellen as Voorstel[]).map((v) => (
                          <article key={v.id} className="border-t border-[var(--lijn)] pt-4 space-y-3">
                            <div className="flex flex-wrap gap-2 items-center">
                              <h4 className="font-medium">{v.pad === "/" ? "Homepage" : v.pad}</h4>
                              <span className="label" data-toon={v.status === "toegepast" ? "goed" : "uit"}>
                                {v.status === "toegepast" && !v.besloten_door ? "Automatisch toegepast" : statusTekst[v.status]}
                              </span>
                            </div>
                            <p className="stil text-sm">{v.reden}</p>
                            <dl className="grid gap-4 lg:grid-cols-2">
                              <div className="min-w-0">
                                <dt className="stil text-sm">Voor de wijziging</dt>
                                <dd className="break-words"><p className="font-medium">{v.vorige_titel}</p><p className="stil text-sm">{v.vorige_beschrijving}</p></dd>
                              </div>
                              <div className="min-w-0">
                                <dt className="stil text-sm">Voorgesteld</dt>
                                <dd className="break-words"><p className="font-medium">{v.titel}</p><p className="stil text-sm">{v.beschrijving}</p></dd>
                              </div>
                            </dl>
                            {v.status === "open" && <SeoBeslissen id={v.id} />}
                          </article>
                        ))}
                      </div>}
                      {!!rapport.bronnen?.length && (
                        <details>
                          <summary className="cursor-pointer font-medium">Vakbronnen ({rapport.bronnen.length})</summary>
                          <ul className="list-disc pl-5 space-y-1 mt-2 text-sm">
                            {rapport.bronnen.map((bron) => (
                              <li key={bron.url}>
                                <a className="tekstknop break-words" href={bron.url} target="_blank" rel="noreferrer">{bron.titel}</a>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
          )}
        </section>

        {techniek && <aside aria-labelledby="seo-koppelingen" className="glas px-5 py-5 space-y-4">
          <div>
            <h2 id="seo-koppelingen" className="text-lg font-semibold">Instellingen en koppelingen</h2>
            <p className="stil mt-1 text-sm">Bekijk welke instellingen zijn ingevuld en test de toegang tot de website en Google.</p>
          </div>
          <ul className="divide-y divide-[var(--lijn)]">
            {koppelingen.map(({ naam, ingesteld, uitleg }) => (
              <li key={naam} className="py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <span className="text-sm font-medium">{naam}</span>
                  <span className="label" data-toon={ingesteld ? "goed" : "let-op"}>{ingesteld ? "Ingesteld" : "Ontbreekt"}</span>
                </div>
                {(!ingesteld || naam !== "Vercel Cron") && <p className="stil mt-1 break-words text-sm">{uitleg}</p>}
              </li>
            ))}
          </ul>
          <SeoVerbindingControleren />
          <div className="border-t border-[var(--lijn)] pt-4 space-y-1 text-sm">
            <p>{config.automatisch ? "Wekelijkse metadatavoorstellen worden automatisch toegepast." : "Een beheerder beoordeelt de metadatavoorstellen."}</p>
            <p className="stil">{!config.beeld ? "AI-covers staan uit." : r2Ingesteld() ? "AI-covers staan aan voor de geplande rondes." : "AI-covers wachten op de koppeling met R2."}</p>
          </div>
          {kanStarten
            ? <SeoRondeStarten />
            : <p className="stil border-t border-[var(--lijn)] pt-4 text-sm">
              {error ? "Handmatig starten is onbeschikbaar zolang de rondes niet kunnen worden opgehaald."
                : dezeWeek ? "Deze week is er al een ronde gestart."
                  : "Een ronde kan starten zodra de bot aanstaat en de nodige koppelingen zijn ingesteld."}
            </p>}
        </aside>}
      </div>
    </>
  );
}
