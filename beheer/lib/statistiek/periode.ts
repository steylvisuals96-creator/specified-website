/** Periodes voor de statistieken, in Brusselse dagen (YYYY-MM-DD), van en tot inbegrepen. */
export type Periode = { sleutel: "7d" | "30d" | "90d" | "12m" | "ytd" | "eigen"; van: string; tot: string; vorigeVan: string; vorigeTot: string };

export const MAX_PERIODEDAGEN = 366;

const STANDAARDPERIODES = ["7d", "30d", "90d", "12m"] as const;

/** De kalenderdag in Brussel als YYYY-MM-DD. */
export function brusselseDag(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

const dag = (s: string) => new Date(`${s}T00:00:00Z`);
const tekst = (d: Date) => d.toISOString().slice(0, 10);
const plus = (s: string, n: number) => {
  const d = dag(s);
  d.setUTCDate(d.getUTCDate() + n);
  return tekst(d);
};

const dagverschil = (van: string, tot: string) => (dag(tot).getTime() - dag(van).getTime()) / 86_400_000;

function isKalenderdag(s: unknown): s is string {
  if (typeof s !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(s)) return false;
  const d = dag(s);
  return Number.isFinite(d.getTime()) && tekst(d) === s;
}

function metVorigePeriode(sleutel: Periode["sleutel"], van: string, tot: string): Periode {
  const vorigeTot = plus(van, -1);
  return { sleutel, van, tot, vorigeVan: plus(vorigeTot, -dagverschil(van, tot)), vorigeTot };
}

export function periodeVan(
  param: string | readonly string[] | undefined,
  nu: Date,
  bereik?: { van?: string | readonly string[]; tot?: string | readonly string[] },
): Periode {
  const vandaag = brusselseDag(nu);

  if (param === "ytd") {
    const jaar = Number(vandaag.slice(0, 4));
    const vorigJaar = jaar - 1;
    const zelfdeDag = `${vorigJaar}${vandaag.slice(4)}`;
    return {
      sleutel: "ytd",
      van: `${jaar}-01-01`,
      tot: vandaag,
      vorigeVan: `${vorigJaar}-01-01`,
      vorigeTot: isKalenderdag(zelfdeDag) ? zelfdeDag : `${vorigJaar}-02-28`,
    };
  }

  if (param === "eigen" && isKalenderdag(bereik?.van) && isKalenderdag(bereik?.tot)) {
    const { van, tot } = bereik;
    if (van <= tot && tot <= vandaag && dagverschil(van, tot) < MAX_PERIODEDAGEN) {
      return metVorigePeriode("eigen", van, tot);
    }
  }

  const sleutel = STANDAARDPERIODES.find((s) => s === param) ?? "30d";
  if (sleutel === "12m") {
    const vorigJaar = dag(vandaag);
    vorigJaar.setUTCFullYear(vorigJaar.getUTCFullYear() - 1);
    return metVorigePeriode(sleutel, plus(tekst(vorigJaar), 1), vandaag);
  }
  return metVorigePeriode(sleutel, plus(vandaag, 1 - Number.parseInt(sleutel, 10)), vandaag);
}

/** Verhouding, of null als de noemer 0 is (dan toont het scherm een streepje, nooit NaN). */
export function deel(teller: number, noemer: number): number | null {
  return noemer > 0 ? teller / noemer : null;
}
