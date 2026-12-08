/** Pure rekenhulpen voor de statistiekenpagina (los van de database, getest). */
export type Dag = { dag: string; bezoekers: number; weergaven: number; nieuweLeads: number };
export type Totalen = { bezoekers: number; weergaven: number; bedrijfsleads: number; kandidaten: number };
export type LeadRij = { sleutel: string; pipeline: string; nieuw: number; gewonnen: number };

/**
 * Totalen over een periode. Bezoekers zijn per dag uniek (de code wisselt elke nacht),
 * dus het totaal is de som van de dagen: één persoon op twee dagen telt twee keer.
 */
export function totalenVan(reeks: Dag[], leads: LeadRij[]): Totalen {
  const som = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  return {
    bezoekers: som(reeks.map((d) => d.bezoekers)),
    weergaven: som(reeks.map((d) => d.weergaven)),
    bedrijfsleads: som(leads.filter((l) => l.pipeline === "bedrijf").map((l) => l.nieuw)),
    kandidaten: som(leads.filter((l) => l.pipeline === "kandidaat").map((l) => l.nieuw)),
  };
}

/** Verschil tegenover de vorige periode als korte tekst; zonder vorige waarde "nieuw" (nooit een oneindig percentage). */
export function verschilTekst(nu: number, vorig: number): { tekst: string; richting: "op" | "neer" | "gelijk" } {
  if (vorig === 0) return nu > 0 ? { tekst: "nieuw", richting: "op" } : { tekst: "–", richting: "gelijk" };
  const pct = Math.round(((nu - vorig) / vorig) * 100);
  if (pct === 0) return { tekst: "0%", richting: "gelijk" };
  return pct > 0 ? { tekst: `+${pct}%`, richting: "op" } : { tekst: `−${Math.abs(pct)}%`, richting: "neer" };
}

export type PerPipeline = { sleutel: string; bedrijf: number; kandidaat: number; gewonnen: number };

/** Zet leadrijen (één per sleutel en pipeline) om naar één rij per sleutel met bedrijven en kandidaten naast elkaar, grootste eerst. */
export function perPipeline(rijen: LeadRij[]): PerPipeline[] {
  const per = new Map<string, PerPipeline>();
  for (const r of rijen) {
    const rij = per.get(r.sleutel) ?? { sleutel: r.sleutel, bedrijf: 0, kandidaat: 0, gewonnen: 0 };
    if (r.pipeline === "bedrijf") rij.bedrijf += Number(r.nieuw) || 0;
    else if (r.pipeline === "kandidaat") rij.kandidaat += Number(r.nieuw) || 0;
    rij.gewonnen += Number(r.gewonnen) || 0;
    per.set(r.sleutel, rij);
  }
  return [...per.values()].sort((a, b) => b.bedrijf + b.kandidaat - (a.bedrijf + a.kandidaat) || a.sleutel.localeCompare(b.sleutel));
}

/** Grenzen van Google voor de p75 van Core Web Vitals: tot en met de eerste is goed, tot en met de tweede matig. */
const VITAL_GRENZEN: Record<string, [number, number]> = { LCP: [2500, 4000], INP: [200, 500], CLS: [0.1, 0.25] };
export type Oordeel = "goed" | "matig" | "slecht";
export function vitalOordeel(naam: string, p75: number): Oordeel | null {
  const g = VITAL_GRENZEN[naam];
  if (!g || !Number.isFinite(p75)) return null;
  return p75 <= g[0] ? "goed" : p75 <= g[1] ? "matig" : "slecht";
}
