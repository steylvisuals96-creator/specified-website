import type { Metadata } from "next";
import Link from "next/link";
import Paginakop from "@/components/Paginakop";
import Kerncijfer from "@/components/statistiek/Kerncijfer";
import Lijngrafiek from "@/components/statistiek/Lijngrafiek";
import Staven from "@/components/statistiek/Staven";
import Toptabel from "@/components/statistiek/Toptabel";
import { vereisBeheerder } from "@/lib/sessie";
import { haalKlikken, haalOverzicht, haalToppen, heeftMetingen } from "@/lib/statistiek/data";
import { KANAAL_LABEL } from "@/lib/statistiek/kanaal";
import { periodeVan, type Periode } from "@/lib/statistiek/periode";

export const metadata: Metadata = { title: "Statistieken" };

const PERIODES: { sleutel: Periode["sleutel"]; label: string; vorige: string }[] = [
  { sleutel: "7d", label: "7 dagen", vorige: "de 7 dagen ervoor" },
  { sleutel: "30d", label: "30 dagen", vorige: "de 30 dagen ervoor" },
  { sleutel: "90d", label: "90 dagen", vorige: "de 90 dagen ervoor" },
  { sleutel: "12m", label: "12 maanden", vorige: "het jaar ervoor" },
];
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
const landNaam = (code: string) => {
  try {
    return new Intl.DisplayNames(["nl-BE"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};

type Params = { periode?: string; tab?: string };

export default async function Statistieken({ searchParams }: { searchParams: Promise<Params> }) {
  await vereisBeheerder();
  const params = await searchParams;
  const p = periodeVan(params.periode, new Date());
  const tab: Tab = TABS.some((t) => t.sleutel === params.tab) ? (params.tab as Tab) : "bezoekers";
  const periode = PERIODES.find((x) => x.sleutel === p.sleutel)!;
  const href = (o: Partial<Params>) => {
    const q = new URLSearchParams({ periode: o.periode ?? p.sleutel, tab: o.tab ?? tab });
    return `/statistieken?${q}`;
  };

  const [overzicht, gemeten] = await Promise.all([haalOverzicht(p), heeftMetingen()]);
  const { reeks, huidige, vorige } = overzicht;

  return (
    <>
      <Paginakop titel="Statistieken" accent={`laatste ${periode.label}`} uitleg="Bezoekers zonder cookies, leads uit elke bron, Google en de snelheid van de website. Bezoekers tellen per dag: wie twee dagen komt, telt twee keer." />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <nav className="segment" aria-label="Periode">
          {PERIODES.map((x) => (
            <Link key={x.sleutel} href={href({ periode: x.sleutel })} aria-current={x.sleutel === p.sleutel ? "page" : undefined} scroll={false}>
              {x.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Kerncijfer label="Bezoekers" waarde={huidige.bezoekers} vorig={vorige.bezoekers} vorigeNaam={periode.vorige} i={0} />
        <Kerncijfer label="Paginaweergaven" waarde={huidige.weergaven} vorig={vorige.weergaven} vorigeNaam={periode.vorige} i={1} />
        <Kerncijfer label="Bedrijfsleads" waarde={huidige.bedrijfsleads} vorig={vorige.bedrijfsleads} vorigeNaam={periode.vorige} hint="Website, zelf toegevoegd en Bullhorn" i={2} />
        <Kerncijfer label="Kandidaten" waarde={huidige.kandidaten} vorig={vorige.kandidaten} vorigeNaam={periode.vorige} hint="Sollicitaties en zelf toegevoegd" i={3} />
      </div>

      <section className="paneel mt-4 opkomst" style={{ "--i": 4 } as React.CSSProperties} aria-labelledby="reeks-kop">
        <h2 id="reeks-kop" className="etiket mb-4">
          Bezoekers per dag
        </h2>
        {gemeten ? (
          <Lijngrafiek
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
          <Link key={t.sleutel} href={href({ tab: t.sleutel })} aria-current={t.sleutel === tab ? "page" : undefined} scroll={false}>
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "bezoekers" && <Bezoekers p={p} />}
      {tab !== "bezoekers" && <p className="paneel text-sm text-[var(--stil)]">Dit onderdeel volgt.</p>}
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
      <Toptabel titel="Meest bekeken pagina's" rijen={paginas} i={0} />
      <Toptabel titel="Kanalen" rijen={kanalen} naam={(s) => KANAAL_LABEL[s as keyof typeof KANAAL_LABEL] ?? s} kolom="Bezoeken" i={1} />
      <Toptabel titel="Verwezen door" rijen={verwijzers} kolom="Bezoeken" leeg="Nog geen bezoekers via een andere site." i={2} />
      <Toptabel titel="Campagnes (UTM)" rijen={campagnes} kolom="Bezoeken" leeg="Nog geen bezoekers via een campagnelink. Maak er een bij een vacature of blogartikel." i={3} />
      <Staven titel="Klikken" staven={klikken.map((k) => ({ label: KLIK[k.soort] ?? k.soort, waarde: k.aantal }))} i={4} />
      <Toptabel titel="Toestel" rijen={toestellen} naam={(s) => TOESTEL[s] ?? s} i={5} />
      <Toptabel titel="Land" rijen={landen} naam={landNaam} i={6} />
      <Toptabel titel="Taal van de pagina" rijen={talen} naam={(s) => TAAL[s] ?? s} i={7} />
    </div>
  );
}
