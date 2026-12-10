import Form from "next/form";
import type { Metadata } from "next";
import Link from "next/link";
import Paginakop from "@/components/Paginakop";
import Kerncijfer from "@/components/statistiek/Kerncijfer";
import Lijngrafiek from "@/components/statistiek/Lijngrafiek";
import Staven from "@/components/statistiek/Staven";
import Leadtabel from "@/components/statistiek/Leadtabel";
import Toptabel from "@/components/statistiek/Toptabel";
import Vacaturetabel from "@/components/statistiek/Vacaturetabel";
import { BRONNEN, HERKOMST_HANDMATIG } from "@/lib/leads";
import { vereisBeheerder } from "@/lib/sessie";
import { haalKlikken, haalLeads, haalOverzicht, haalToppen, haalUitkomst, haalUptime, haalVacatures, haalVitals, heeftMetingen, type Vitalrij } from "@/lib/statistiek/data";
import { haalGoogle, type Rij } from "@/lib/statistiek/google";
import { KANAAL_LABEL } from "@/lib/statistiek/kanaal";
import { brusselseDag, deel, MAX_PERIODEDAGEN, periodeVan, type Periode } from "@/lib/statistiek/periode";
import { perPipeline, vitalOordeel, type Oordeel } from "@/lib/statistiek/reken";

export const metadata: Metadata = { title: "Statistieken" };

const PERIODES: { sleutel: Periode["sleutel"]; label: string; vorige: string }[] = [
  { sleutel: "7d", label: "7 dagen", vorige: "de 7 dagen ervoor" },
  { sleutel: "30d", label: "30 dagen", vorige: "de 30 dagen ervoor" },
  { sleutel: "90d", label: "90 dagen", vorige: "de 90 dagen ervoor" },
  { sleutel: "12m", label: "12 maanden", vorige: "het jaar ervoor" },
  { sleutel: "ytd", label: "YTD", vorige: "dezelfde periode vorig jaar" },
  { sleutel: "eigen", label: "Eigen periode", vorige: "de even lange periode ervoor" },
];
const DATUMBEREIK = new Intl.DateTimeFormat("nl-BE", { dateStyle: "medium", timeZone: "UTC" });

const TABS = [
  { sleutel: "bezoekers", label: "Bezoekers" },
  { sleutel: "vacatures", label: "Vacatures" },
  { sleutel: "leads", label: "Leads" },
  { sleutel: "google", label: "Google" },
  { sleutel: "snelheid", label: "Snelheid en uptime" },
] as const;
type Tab = (typeof TABS)[number]["sleutel"];

const TOESTEL: Record<string, string> = { desktop: "Computer", mobiel: "Smartphone", tablet: "Tablet" };
const TAAL: Record<string, string> = { nl: "Nederlands", en: "Engels" };
const KLIK: Record<string, string> = {
  telefoon: "Telefoonnummer aangetikt",
  email: "E-mailadres aangeklikt",
  linkedin: "Naar LinkedIn",
  solliciteer: "Solliciteerknop",
  formulier_open: "Naar een formulier",
  formulier_verstuurd: "Formulier verstuurd",
};
const BRON_STAT: Record<string, string> = { website: "Website", zelf: "Zelf toegevoegd", bullhorn: "Bullhorn" };
const PIPELINE: Record<string, { naam: string; uitkomst: string }> = {
  bedrijf: { naam: "Bedrijven", uitkomst: "Klanten gewonnen" },
  kandidaat: { naam: "Kandidaten", uitkomst: "Geplaatst" },
};
/** Label uit een lijst, met een eigen tekst voor leads zonder waarde ("onbekend" uit de database). */
const label = (lijst: Record<string, string>, onbekend: string) => (s: string) => (s === "onbekend" ? onbekend : (lijst[s] ?? s));
const landNaam = (code: string) => {
  try {
    return new Intl.DisplayNames(["nl-BE"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};

const PAGINA: Record<string, string> = {
  "/": "Home",
  "/vacatures": "Vacatures",
  "/voor-bedrijven": "Voor bedrijven",
  "/voor-engineers": "Voor engineers",
  "/open-sollicitatie": "Open sollicitatie",
  "/blog": "Blog",
  "/faq": "Veelgestelde vragen",
  "/contact": "Contact",
  "/privacy": "Privacy",
  "/cookies": "Cookies",
  "/disclaimer": "Disclaimer",
  "/toegankelijkheid": "Toegankelijkheid",
};
const ENGELS_PAD: Record<string, string> = {
  "/jobs": "/vacatures",
  "/for-companies": "/voor-bedrijven",
  "/for-engineers": "/voor-engineers",
  "/open-application": "/open-sollicitatie",
  "/accessibility": "/toegankelijkheid",
};
/** Leesbare naam van een pad: "/en/jobs/x" wordt "Vacature: x (Engels)". Onbekende paden blijven zoals ze zijn. */
const paginaNaam = (pad: string) => {
  const engels = pad === "/en" || pad.startsWith("/en/");
  const kaal = engels ? pad.slice(3) || "/" : pad;
  const nlPad = kaal.replace(/^\/[^/]*/, (deel) => ENGELS_PAD[deel] ?? deel);
  const [, map, slug] = nlPad.split("/");
  const soort = slug && (map === "vacatures" ? "Vacature" : map === "blog" ? "Artikel" : "");
  // Vacatureadressen eindigen op een code van zes tekens.
  const naam = soort ? `${soort}: ${slug.replace(/-[0-9a-f]{6}$/, "").replace(/-/g, " ")}` : (PAGINA[nlPad] ?? pad);
  return engels && naam !== pad ? `${naam} (Engels)` : naam;
};

type Params = { [veld in "periode" | "tab" | "van" | "tot"]?: string | string[] };

export default async function Statistieken({ searchParams }: { searchParams: Promise<Params> }) {
  await vereisBeheerder();
  const params = await searchParams;
  const nu = new Date();
  const p = periodeVan(params.periode, nu, params);
  const tab = TABS.find((t) => t.sleutel === params.tab)?.sleutel ?? "bezoekers";
  const periode = PERIODES.find((x) => x.sleutel === p.sleutel)!;
  const eigenGekozen = params.periode === "eigen";
  const vandaag = brusselseDag(nu);
  const ongeldigePeriode = eigenGekozen && p.sleutel !== "eigen";
  const periodeTitel = p.sleutel === "eigen" || p.sleutel === "ytd"
    ? DATUMBEREIK.formatRange(new Date(p.van), new Date(p.tot))
    : `laatste ${periode.label}`;
  const href = (nieuwePeriode: Periode["sleutel"], nieuwTab: Tab = tab) => {
    const q = new URLSearchParams({ periode: nieuwePeriode, tab: nieuwTab });
    if (nieuwePeriode === "eigen") {
      q.set("van", p.van);
      q.set("tot", p.tot);
    }
    return `/statistieken?${q}`;
  };

  const [overzicht, gemeten] = await Promise.all([haalOverzicht(p), heeftMetingen()]);
  const { reeks, huidige, vorige } = overzicht;

  return (
    <>
      <Paginakop titel="Statistieken" accent={periodeTitel} uitleg="Hoeveel mensen de website bezoeken, hoe ze er komen en wat dat oplevert." />

      <div className="mb-5">
        <nav className="segment max-w-full flex-wrap" aria-label="Periode">
          {PERIODES.map((x) => (
            <Link
              key={x.sleutel}
              href={href(x.sleutel)}
              aria-current={x.sleutel === (eigenGekozen ? "eigen" : p.sleutel) ? "page" : undefined}
              aria-label={x.sleutel === "ytd" ? "YTD, sinds 1 januari" : undefined}
              scroll={false}
            >
              {x.label}
            </Link>
          ))}
        </nav>
        {eigenGekozen && (
          <Form
            key={`${p.van}/${p.tot}/${tab}/${ongeldigePeriode}`}
            action="/statistieken"
            scroll={false}
            aria-label="Eigen periode"
            className="mt-3 flex flex-wrap items-end gap-3"
          >
            <input type="hidden" name="periode" value="eigen" />
            <input type="hidden" name="tab" value={tab} />
            <label className="min-w-0">
              <span className="veld-label">Van</span>
              <input className="invoer" name="van" type="date" defaultValue={p.van} max={vandaag} required />
            </label>
            <label className="min-w-0">
              <span className="veld-label">Tot en met</span>
              <input className="invoer" name="tot" type="date" defaultValue={p.tot} max={vandaag} required />
            </label>
            <button type="submit" className="knop knop-stil">Toepassen</button>
            {ongeldigePeriode && (
              <p role="alert" className="veld-fout basis-full">
                Kies een geldige periode van maximaal {MAX_PERIODEDAGEN} dagen, tot en met vandaag. Je ziet nu de laatste 30 dagen.
              </p>
            )}
          </Form>
        )}
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Kerncijfer label="Bezoekers" waarde={huidige.bezoekers} vorig={vorige.bezoekers} vorigeNaam={periode.vorige} hint="Mensen per dag. Wie twee dagen komt, telt twee keer." i={0} />
        <Kerncijfer label="Bekeken pagina's" waarde={huidige.weergaven} vorig={vorige.weergaven} vorigeNaam={periode.vorige} hint="Elke pagina die geopend werd" i={1} />
        <Kerncijfer label="Bedrijfsleads" waarde={huidige.bedrijfsleads} vorig={vorige.bedrijfsleads} vorigeNaam={periode.vorige} hint="Bedrijven die interesse toonden" i={2} />
        <Kerncijfer label="Kandidaten" waarde={huidige.kandidaten} vorig={vorige.kandidaten} vorigeNaam={periode.vorige} hint="Sollicitaties en zelf toegevoegd" i={3} />
      </div>

      <section className="paneel mt-4 opkomst" style={{ "--i": 4 } as React.CSSProperties} aria-labelledby="reeks-kop">
        <h2 id="reeks-kop" className="etiket mb-4">
          Bezoekers per dag
        </h2>
        {gemeten ? (
          <Lijngrafiek
            key={`${p.van}/${p.tot}`}
            naam="Bezoekers"
            eenheid="bezoekers"
            punten={reeks.map((d) => ({
              dag: d.dag,
              waarde: d.bezoekers,
              extra: [
                { label: "paginaweergaven", waarde: d.weergaven },
                { label: "nieuwe leads", waarde: d.nieuweLeads },
              ],
            }))}
          />
        ) : (
          <p className="text-sm text-[var(--stil)] max-w-[60ch]">De meting start zodra de website op specified.be staat. Leads tellen al mee, ook die van vóór de meting.</p>
        )}
      </section>

      <nav className="segment mt-6 mb-4 max-w-full overflow-x-auto" aria-label="Onderdeel">
        {TABS.map((t) => (
          <Link key={t.sleutel} href={href(p.sleutel, t.sleutel)} aria-current={t.sleutel === tab ? "page" : undefined} scroll={false}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "bezoekers" && <Bezoekers p={p} />}
      {tab === "vacatures" && <Vacatures p={p} />}
      {tab === "leads" && <Leads p={p} />}
      {tab === "google" && <Google p={p} />}
      {tab === "snelheid" && <Snelheid p={p} />}
    </>
  );
}

async function Bezoekers({ p }: { p: Periode }) {
  const [paginas, kanalen, verwijzers, campagnes, toestellen, landen, talen, klikken] = await Promise.all([
    haalToppen(p, "pad"),
    haalToppen(p, "kanaal"),
    haalToppen(p, "verwijzer"),
    haalToppen(p, "utm_campaign"),
    haalToppen(p, "toestel"),
    haalToppen(p, "land"),
    haalToppen(p, "taal"),
    haalKlikken(p),
  ]);
  return (
    <div className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
      <Toptabel titel="Meest bekeken pagina's" rijen={paginas} naam={paginaNaam} i={0} />
      <Toptabel titel="Hoe bezoekers binnenkomen" rijen={kanalen} naam={(s) => KANAAL_LABEL[s as keyof typeof KANAAL_LABEL] ?? s} kolom="Bezoeken" i={1} />
      <Toptabel titel="Via welke andere website" rijen={verwijzers} kolom="Bezoeken" leeg="Nog geen bezoekers via een andere site." i={2} />
      <Toptabel titel="Via een campagnelink" rijen={campagnes} kolom="Bezoeken" leeg="Nog geen bezoekers via een campagnelink. Maak er een bij een vacature of blogartikel." i={3} />
      <Staven titel="Wat bezoekers aanklikken" staven={klikken.map((k) => ({ label: KLIK[k.soort] ?? k.soort, waarde: k.aantal }))} i={4} />
      <Toptabel titel="Toestel" rijen={toestellen} naam={(s) => TOESTEL[s] ?? s} i={5} />
      <Toptabel titel="Land" rijen={landen} naam={landNaam} i={6} />
      <Toptabel titel="Taal van de pagina" rijen={talen} naam={(s) => TAAL[s] ?? s} i={7} />
    </div>
  );
}

async function Vacatures({ p }: { p: Periode }) {
  const rijen = await haalVacatures(p);
  if (rijen.length === 0) return <p className="paneel text-sm text-[var(--stil)]">Nog geen vacatures.</p>;
  return <Vacaturetabel rijen={rijen} />;
}

async function Leads({ p }: { p: Periode }) {
  const [bronnen, formulieren, herkomst, kanalen, campagnes, uitkomst] = await Promise.all([
    haalLeads(p, "bron_stat"),
    haalLeads(p, "formulier"),
    haalLeads(p, "herkomst"),
    haalLeads(p, "kanaal"),
    haalLeads(p, "utm_campaign"),
    haalUitkomst(p),
  ]);
  const nieuw = (rijen: typeof bronnen) => perPipeline(rijen).filter((r) => r.bedrijf + r.kandidaat > 0);
  // Campagnes met resultaat: dezelfde splitsing, maar op gewonnen klanten en plaatsingen.
  const metResultaat = perPipeline(campagnes.filter((r) => r.sleutel !== "onbekend" && r.gewonnen > 0).map((r) => ({ ...r, nieuw: r.gewonnen })));
  const dagen = (d: number | null) => (d === null ? "–" : `${d.toLocaleString("nl-BE", { maximumFractionDigits: 1 })} ${d === 1 ? "dag" : "dagen"}`);
  const procent = (d: number | null) => (d === null ? "–" : `${Math.round(d * 100)}%`);

  return (
    <div className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
      <section className="paneel opkomst min-w-0 lg:col-span-2" style={{ "--i": 0 } as React.CSSProperties} aria-labelledby="uitkomst-kop">
        <h2 id="uitkomst-kop" className="etiket mb-3">
          Resultaat per pipeline
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px] min-w-[32rem]">
            <thead>
              <tr className="text-[12px] text-[var(--zwak)]">
                <th scope="col" className="pb-2 text-left font-normal">
                  <span className="sr-only">Pipeline</span>
                </th>
                <th scope="col" className="pb-2 pl-3 text-right font-normal">
                  Gewonnen of geplaatst
                </th>
                <th scope="col" className="pb-2 pl-3 text-right font-normal">
                  Aandeel van de afgesloten leads
                </th>
                <th scope="col" className="pb-2 pl-3 text-right font-normal">
                  Gemiddelde doorlooptijd
                </th>
              </tr>
            </thead>
            <tbody>
              {(["bedrijf", "kandidaat"] as const).map((pl) => {
                const u = uitkomst.find((x) => x.pipeline === pl);
                return (
                  <tr key={pl} className="border-t border-[var(--lijn)]">
                    <th scope="row" className="py-2 pr-3 text-left font-normal">
                      {PIPELINE[pl].naam} <span className="text-[var(--stil)]">· {PIPELINE[pl].uitkomst.toLocaleLowerCase("nl-BE")}</span>
                    </th>
                    <td className="py-2 pl-3 text-right cijfer">{(u?.gewonnen ?? 0).toLocaleString("nl-BE")}</td>
                    <td className="py-2 pl-3 text-right cijfer">{procent(u ? deel(u.gewonnen, u.afgesloten) : null)}</td>
                    <td className="py-2 pl-3 text-right cijfer">{dagen(u?.gemDoorlooptijd ?? null)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12.5px] text-[var(--stil)] max-w-[70ch]">
          Afgesloten wil zeggen gewonnen, verloren, geplaatst of afgewezen in deze periode. De doorlooptijd loopt van de eerste dag van de lead tot de dag dat hij gewonnen of geplaatst is.
        </p>
      </section>
      <Leadtabel titel="Nieuwe leads per bron" rijen={nieuw(bronnen)} naam={label(BRON_STAT, "Onbekend")} i={1} />
      <Leadtabel titel="Per formulier" rijen={nieuw(formulieren)} naam={label(BRONNEN, "Geen formulier (zelf of Bullhorn)")} i={2} />
      <Leadtabel
        titel="Hoe kwamen ze bij ons?"
        rijen={nieuw(herkomst)}
        naam={label(HERKOMST_HANDMATIG, "Niet ingevuld")}
        i={3}
      />
      <Leadtabel titel="Per kanaal" rijen={nieuw(kanalen)} naam={label(KANAAL_LABEL, "Onbekend (geen bezoek gemeten)")} i={4} />
      <Leadtabel titel="Per campagne (UTM)" rijen={nieuw(campagnes)} naam={label({}, "Zonder campagne")} i={5} />
      <Leadtabel
        titel="Campagnes met resultaat"
        rijen={metResultaat}
        kolommen={["Klanten gewonnen", "Geplaatst"]}
        leeg="Nog geen campagne die tot een gewonnen klant of plaatsing leidde."
        i={6}
      />
    </div>
  );
}

const nl = (n: number, cijfers = 0) => n.toLocaleString("nl-BE", { maximumFractionDigits: cijfers, minimumFractionDigits: cijfers });

function Googletabel({ titel, rijen, i }: { titel: string; rijen: Rij[]; i: number }) {
  return (
    <section className="paneel opkomst min-w-0" style={{ "--i": i } as React.CSSProperties} aria-label={titel}>
      <h2 className="etiket mb-3">{titel}</h2>
      {rijen.length === 0 ? (
        <p className="text-sm text-[var(--stil)]">Nog geen gegevens van Google in deze periode.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px] min-w-[30rem]">
            <thead>
              <tr className="text-[12px] text-[var(--zwak)]">
                <th scope="col" className="pb-2 text-left font-normal">
                  <span className="sr-only">{titel}</span>
                </th>
                <th scope="col" className="pb-2 pl-3 text-right font-normal">Klikken</th>
                <th scope="col" className="pb-2 pl-3 text-right font-normal">Vertoningen</th>
                <th scope="col" className="pb-2 pl-3 text-right font-normal">Positie</th>
              </tr>
            </thead>
            <tbody>
              {rijen.map((r) => (
                <tr key={r.sleutel} className="border-t border-[var(--lijn)]">
                  <th scope="row" className="py-2 pr-3 text-left font-normal">
                    <span className="block truncate max-w-[38ch]" title={r.sleutel}>
                      {r.sleutel}
                    </span>
                  </th>
                  <td className="py-2 pl-3 text-right cijfer">{nl(r.klikken)}</td>
                  <td className="py-2 pl-3 text-right cijfer">{nl(r.vertoningen)}</td>
                  <td className="py-2 pl-3 text-right cijfer">{nl(r.positie, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

async function Google({ p }: { p: Periode }) {
  const g = await haalGoogle(p);
  if (!g.gekoppeld) return <p className="paneel text-sm text-[var(--stil)]">Nog niet gekoppeld met Google Search Console.</p>;
  if (g.fout !== undefined) return <p className="paneel text-sm text-[var(--stil)]">{g.fout}</p>;
  const tegels = [
    { label: "Klikken uit Google", waarde: nl(g.totaal.klikken) },
    { label: "Vertoningen", waarde: nl(g.totaal.vertoningen) },
    { label: "Klikratio", waarde: `${nl(g.totaal.ctr * 100, 1)}%` },
    { label: "Gemiddelde positie", waarde: nl(g.totaal.positie, 1) },
  ];
  return (
    <>
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {tegels.map((t, i) => (
          <section key={t.label} className="paneel opkomst" style={{ "--i": i } as React.CSSProperties}>
            <h2 className="etiket">{t.label}</h2>
            <p className="mt-2 text-[28px] leading-none cijfer">{t.waarde}</p>
          </section>
        ))}
      </div>
      <p className="mt-3 mb-4 text-[12.5px] text-[var(--stil)] max-w-[70ch]">Zoekopdrachten vanuit België. Google loopt twee à drie dagen achter en verbergt zeldzame zoektermen.</p>
      <div className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-2">
        <Googletabel titel="Zoektermen" rijen={g.zoektermen} i={4} />
        <Googletabel titel="Pagina's" rijen={g.paginas} i={5} />
      </div>
    </>
  );
}

const OORDEEL: Record<Oordeel, { tekst: string; toon: string; teken: string }> = {
  goed: { tekst: "Goed", toon: "goed", teken: "✓" },
  matig: { tekst: "Kan beter", toon: "let-op", teken: "!" },
  slecht: { tekst: "Traag", toon: "fout", teken: "✕" },
};
const VITALS = [
  { naam: "LCP", uitleg: "Laden", toon: (v: number) => `${nl(v / 1000, 1)} s` },
  { naam: "INP", uitleg: "Reageren", toon: (v: number) => `${nl(v)} ms` },
  { naam: "CLS", uitleg: "Verspringen", toon: (v: number) => nl(v, 2) },
] as const;

function Vitalcel({ rij }: { rij?: Vitalrij }) {
  if (!rij) return <td className="py-2 pl-3 text-right text-[var(--zwak)]">–</td>;
  const naam = VITALS.find((v) => v.naam === rij.naam)!;
  const o = vitalOordeel(rij.naam, rij.p75);
  return (
    <td className="py-2 pl-3 text-right whitespace-nowrap">
      <span className="cijfer">{naam.toon(rij.p75)}</span>{" "}
      {o && (
        <span className="label ml-1" data-toon={OORDEEL[o].toon}>
          <span aria-hidden="true">{OORDEEL[o].teken} </span>
          {OORDEEL[o].tekst}
        </span>
      )}
    </td>
  );
}

async function Snelheid({ p }: { p: Periode }) {
  const [vitals, uptime] = await Promise.all([haalVitals(p), haalUptime(p)]);
  const groepen = new Map<string, { pad: string; toestel: string; metingen: number; per: Map<string, Vitalrij> }>();
  for (const v of vitals) {
    if (!VITALS.some((x) => x.naam === v.naam)) continue;
    const sleutel = `${v.pad}|${v.toestel}`;
    const g = groepen.get(sleutel) ?? { pad: v.pad, toestel: v.toestel, metingen: 0, per: new Map() };
    g.per.set(v.naam, v);
    g.metingen = Math.max(g.metingen, v.metingen);
    groepen.set(sleutel, g);
  }
  const rijen = [...groepen.values()].sort((a, b) => b.metingen - a.metingen).slice(0, 25);
  const pct = deel(uptime.ok, uptime.controles);
  const tijd = (iso: string) => new Date(iso).toLocaleString("nl-BE", { timeZone: "Europe/Brussels", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="grid gap-4 grid-cols-[minmax(0,1fr)]">
      <section className="paneel opkomst min-w-0" style={{ "--i": 0 } as React.CSSProperties} aria-labelledby="vitals-kop">
        <h2 id="vitals-kop" className="etiket mb-1">
          Snelheid bij echte bezoekers
        </h2>
        <p className="mb-3 text-[12.5px] text-[var(--stil)] max-w-[70ch]">
          De waarde die drie op vier bezoekers haalt (p75), beoordeeld met de grenzen van Google: laden tot 2,5 s, reageren tot 200 ms en verspringen tot 0,1 is goed.
        </p>
        {rijen.length === 0 ? (
          <p className="text-sm text-[var(--stil)]">Nog geen metingen in deze periode.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13.5px] min-w-[46rem]">
              <thead>
                <tr className="text-[12px] text-[var(--zwak)]">
                  <th scope="col" className="pb-2 text-left font-normal">Pagina</th>
                  <th scope="col" className="pb-2 pl-3 text-left font-normal">Toestel</th>
                  {VITALS.map((v) => (
                    <th key={v.naam} scope="col" className="pb-2 pl-3 text-right font-normal">
                      {v.uitleg} <span className="text-[var(--zwak)]">({v.naam})</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rijen.map((r) => (
                  <tr key={`${r.pad}|${r.toestel}`} className="border-t border-[var(--lijn)]">
                    <th scope="row" className="py-2 pr-3 text-left font-normal">
                      <span className="block truncate max-w-[30ch]" title={r.pad}>
                        {r.pad}
                      </span>
                    </th>
                    <td className="py-2 pl-3 text-[var(--stil)]">{TOESTEL[r.toestel] ?? r.toestel}</td>
                    {VITALS.map((v) => (
                      <Vitalcel key={v.naam} rij={r.per.get(v.naam)} />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="paneel opkomst min-w-0" style={{ "--i": 1 } as React.CSSProperties} aria-labelledby="uptime-kop">
        <h2 id="uptime-kop" className="etiket mb-3">
          Bereikbaarheid
        </h2>
        <dl className="grid gap-4 grid-cols-2 sm:grid-cols-3">
          <div>
            <dt className="text-[12px] text-[var(--zwak)]">Uptime</dt>
            <dd className="mt-1 text-[24px] leading-none cijfer">{pct === null ? "–" : `${nl(pct * 100, pct === 1 ? 0 : 2)}%`}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-[var(--zwak)]">Gemiddelde antwoordtijd</dt>
            <dd className="mt-1 text-[24px] leading-none cijfer">{uptime.gemMs === null ? "–" : `${nl(uptime.gemMs)} ms`}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-[var(--zwak)]">Controles</dt>
            <dd className="mt-1 text-[24px] leading-none cijfer">{nl(uptime.controles)}</dd>
          </div>
        </dl>
        <p className="mt-3 text-[12.5px] text-[var(--stil)] max-w-[70ch]">Elke vijf minuten vraagt de server de website op. De antwoordtijd is de tijd die de website zelf nodig heeft, zonder het netwerk.</p>
        <h3 className="etiket mt-5 mb-2">Storingen</h3>
        {uptime.storingen.length === 0 ? (
          <p className="text-sm text-[var(--stil)]">{uptime.controles === 0 ? "Nog geen controles in deze periode." : "Geen storingen in deze periode."}</p>
        ) : (
          <ul className="text-[13.5px]">
            {uptime.storingen.map((s) => (
              <li key={s.begin} className="border-t border-[var(--lijn)] py-2">
                <span className="label mr-2" data-toon="fout">
                  <span aria-hidden="true">✕ </span>Onbereikbaar
                </span>
                {s.begin === s.einde ? tijd(s.begin) : `${tijd(s.begin)} tot ${tijd(s.einde)}`}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
