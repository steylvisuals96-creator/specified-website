/** Periodes voor de statistieken, in Brusselse dagen (YYYY-MM-DD), van en tot inbegrepen. */
export type Periode = { sleutel: "7d" | "30d" | "90d" | "12m"; van: string; tot: string; vorigeVan: string; vorigeTot: string };

const SLEUTELS = ["7d", "30d", "90d", "12m"] as const;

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

export function periodeVan(param: string | undefined, nu: Date): Periode {
  const sleutel = (SLEUTELS as readonly string[]).includes(param ?? "") ? (param as Periode["sleutel"]) : "30d";
  const tot = brusselseDag(nu);
  let van: string;
  if (sleutel === "12m") {
    const d = dag(tot);
    d.setUTCFullYear(d.getUTCFullYear() - 1);
    van = plus(tekst(d), 1);
  } else {
    van = plus(tot, -(Number.parseInt(sleutel, 10) - 1));
  }
  const dagen = Math.round((dag(tot).getTime() - dag(van).getTime()) / 86_400_000) + 1;
  const vorigeTot = plus(van, -1);
  return { sleutel, van, tot, vorigeVan: plus(vorigeTot, -(dagen - 1)), vorigeTot };
}

/** Verhouding, of null als de noemer 0 is (dan toont het scherm een streepje, nooit NaN). */
export function deel(teller: number, noemer: number): number | null {
  return noemer > 0 ? teller / noemer : null;
}
