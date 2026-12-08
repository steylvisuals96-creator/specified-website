import "server-only";
import { supabaseServer } from "../supabase/server";
import type { Periode } from "./periode";
import { totalenVan, type Dag, type LeadRij, type Totalen } from "./reken";

/**
 * Leest de statistieken via de stat_*-functies (Supabase). Die controleren zelf dat de
 * gebruiker beheerder is met tweestaplogin (RLS); de pagina vraagt het ook al.
 * Een fout wordt een lege lijst: één kapotte tabel mag de rest van de pagina niet tegenhouden.
 */
export type { Dag, LeadRij, Totalen };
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

export type LeadDimensie = "bron_stat" | "formulier" | "herkomst" | "kanaal" | "utm_campaign";
export type Vacaturecijfer = {
  id: string | null;
  slug: string;
  titel: string;
  ingevuld: boolean;
  bezoekers: number;
  sollicitatiesWeb: number;
  kandidatenAnder: number;
  topKanaal: string | null;
};
export type Uitkomst = { pipeline: string; gewonnen: number; afgesloten: number; gemDoorlooptijd: number | null };

/** Vacatures met bezoekers en sollicitaties; het id komt erbij zodat de titel naar de vacature in het beheer kan linken. */
export async function haalVacatures(p: Periode): Promise<Vacaturecijfer[]> {
  const sb = await supabaseServer();
  const [rijen, ids] = await Promise.all([
    rpc<{ slug: string; titel: string; ingevuld: boolean; bezoekers: number; sollicitaties_web: number; kandidaten_ander: number; top_kanaal: string | null }>("stat_vacatures", { p_van: p.van, p_tot: p.tot }),
    sb.from("vacatures").select("id, slug"),
  ]);
  const idVan = new Map((ids.data ?? []).map((v: { id: string; slug: string }) => [v.slug, v.id]));
  return rijen.map((r) => ({
    id: idVan.get(r.slug) ?? null,
    slug: r.slug,
    titel: r.titel,
    ingevuld: r.ingevuld,
    bezoekers: r.bezoekers,
    sollicitatiesWeb: r.sollicitaties_web,
    kandidatenAnder: r.kandidaten_ander,
    topKanaal: r.top_kanaal,
  }));
}

export const haalLeads = (p: Periode, dimensie: LeadDimensie) => rpc<LeadRij>("stat_leads", { p_van: p.van, p_tot: p.tot, p_dimensie: dimensie });

export async function haalUitkomst(p: Periode): Promise<Uitkomst[]> {
  return (await rpc<{ pipeline: string; gewonnen: number; afgesloten: number; gem_doorlooptijd: number | string | null }>("stat_uitkomst", { p_van: p.van, p_tot: p.tot })).map((r) => ({
    pipeline: r.pipeline,
    gewonnen: r.gewonnen,
    afgesloten: r.afgesloten,
    // numeric komt als tekst of getal terug; null blijft null (geen NaN).
    gemDoorlooptijd: r.gem_doorlooptijd == null ? null : Number(r.gem_doorlooptijd),
  }));
}

export type Vitalrij = { pad: string; toestel: string; naam: string; p75: number; metingen: number };
export const haalVitals = (p: Periode) => rpc<Vitalrij>("stat_vitals", { p_van: p.van, p_tot: p.tot });

export type Uptime = { controles: number; ok: number; gemMs: number | null; storingen: { begin: string; einde: string }[] };
export async function haalUptime(p: Periode): Promise<Uptime> {
  const [cijfers, storingen] = await Promise.all([
    rpc<{ controles: number; ok: number; gem_ms: number | null }>("stat_uptime", { p_van: p.van, p_tot: p.tot }),
    rpc<{ begin_tijd: string; einde_tijd: string }>("stat_storingen", { p_van: p.van, p_tot: p.tot }),
  ]);
  const c = cijfers[0];
  return {
    controles: c?.controles ?? 0,
    ok: c?.ok ?? 0,
    gemMs: c?.gem_ms ?? null,
    storingen: storingen.map((s) => ({ begin: s.begin_tijd, einde: s.einde_tijd })),
  };
}
