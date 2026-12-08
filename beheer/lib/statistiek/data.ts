import "server-only";
import { supabaseServer } from "../supabase/server";
import type { Periode } from "./periode";
import { totalenVan, type Dag, type LeadRij, type Totalen } from "./reken";

/**
 * Leest de statistieken via de stat_*-functies (Supabase). Die controleren zelf dat de
 * gebruiker beheerder is met tweestaplogin (RLS); de pagina vraagt het ook al.
 * Een fout wordt een lege lijst: één kapotte tabel mag de rest van de pagina niet tegenhouden.
 */
export type { Dag, Totalen };
export type Dimensie = "pad" | "kanaal" | "verwijzer" | "utm_campaign" | "toestel" | "land" | "taal";
export type Top = { sleutel: string; bezoekers: number; weergaven: number };
export type Klik = { soort: string; aantal: number };

async function rpc<T>(naam: string, args: Record<string, unknown>): Promise<T[]> {
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc(naam, args);
  if (error) {
    console.error(`[statistieken] ${naam}`, error.code, error.message);
    return [];
  }
  return (data ?? []) as T[];
}

const reeks = async (van: string, tot: string): Promise<Dag[]> =>
  (await rpc<{ dag: string; bezoekers: number; weergaven: number; nieuwe_leads: number }>("stat_reeks", { p_van: van, p_tot: tot })).map((r) => ({
    dag: r.dag,
    bezoekers: r.bezoekers,
    weergaven: r.weergaven,
    nieuweLeads: r.nieuwe_leads,
  }));

const leadsPerBron = (van: string, tot: string) => rpc<LeadRij>("stat_leads", { p_van: van, p_tot: tot, p_dimensie: "bron_stat" });

export async function haalOverzicht(p: Periode): Promise<{ reeks: Dag[]; huidige: Totalen; vorige: Totalen }> {
  const [nu, toen, leadsNu, leadsToen] = await Promise.all([reeks(p.van, p.tot), reeks(p.vorigeVan, p.vorigeTot), leadsPerBron(p.van, p.tot), leadsPerBron(p.vorigeVan, p.vorigeTot)]);
  return { reeks: nu, huidige: totalenVan(nu, leadsNu), vorige: totalenVan(toen, leadsToen) };
}

export const haalToppen = (p: Periode, dimensie: Dimensie) => rpc<Top>("stat_toppen", { p_van: p.van, p_tot: p.tot, p_dimensie: dimensie });

export const haalKlikken = (p: Periode) => rpc<Klik>("stat_klikken", { p_van: p.van, p_tot: p.tot });

/** Bezoekers van de laatste 7 dagen (som per dag), voor de tegel op het overzicht. */
export async function bezoekersDezeWeek(p: Periode): Promise<number> {
  return (await reeks(p.van, p.tot)).reduce((t, d) => t + d.bezoekers, 0);
}

/** Is er ooit al iets gemeten? Zo niet, dan toont de pagina de uitleg vóór de livegang. */
export async function heeftMetingen(): Promise<boolean> {
  const sb = await supabaseServer();
  const { count } = await sb.from("meting_weergaven").select("id", { count: "exact", head: true }).limit(1);
  return (count ?? 0) > 0;
}
