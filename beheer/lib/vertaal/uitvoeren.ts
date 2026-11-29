import "server-only";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { paginaSchema } from "../paginas-server";
import { verversWebsite, WEBSITE_URL } from "../website";
import { homepageMet, homepageVelden, paginaVelden, rijVelden, type Engels, type Tabel } from "./bronnen";
import { plan, vertaalVelden, type Bron, type Veld } from "./kern";
import { gatewayVertaler, VertaalFout, vertaalSleutel } from "./gateway";

type Obj = Record<string, unknown>;
type Taak = { velden: Veld[]; bron: Bron; bewaar: (waarden: Obj, wis: string[], bron: Bron) => Promise<void>; paden: string[]; naam: string };

const mis = (error: { message?: string } | null) => {
  if (error) throw new Error("Het Engels kon niet worden opgeslagen.");
};

async function rijTaak(sb: SupabaseClient, tabel: Tabel, rij: Obj): Promise<Taak> {
  const en = (rij.en ?? {}) as Engels;
  const slug = String(rij.slug ?? "");
  return {
    velden: rijVelden(tabel, rij),
    bron: en.bron ?? {},
    naam: String(rij.titel ?? [rij.voornaam, rij.achternaam].filter(Boolean).join(" ")),
    paden: tabel === "team" ? ["/en"] : tabel === "blog" ? ["/en/blog", `/en/blog/${slug}`] : ["/en", "/en/jobs", `/en/jobs/${slug}`],
    async bewaar(waarden, wis, bron) {
      const velden: Obj = { ...en.velden, ...waarden };
      for (const id of wis) delete velden[id];
      const { error } = await sb.from(tabel).update({ en: { velden, bron } }).eq("id", rij.id as string).select("id").single();
      mis(error);
    },
  };
}

async function homepageStandaard(): Promise<Obj | null> {
  try {
    const res = await fetch(`${WEBSITE_URL}/api/pagina-schema`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(5000) });
    return res.ok ? (((await res.json()) as { homepage?: { nl?: Obj } }).homepage?.nl ?? null) : null;
  } catch {
    return null;
  }
}

/** Een rij uit pagina_inhoud: de homepage of een van de doorklikpagina's. */
type PaginaRij = { sleutel: string; waarde: unknown; vertaald_bron: unknown };

async function paginaTaak(sb: SupabaseClient, sleutel: string, rijen?: PaginaRij[]): Promise<Taak | null> {
  let data = rijen;
  if (!data) {
    const res = await sb.from("pagina_inhoud").select("sleutel, waarde, vertaald_bron").in("sleutel", [sleutel, `en:${sleutel}`]);
    if (res.error) throw new Error("De teksten konden niet gelezen worden.");
    data = res.data as PaginaRij[];
  }
  const nl = (data.find((r) => r.sleutel === sleutel)?.waarde ?? {}) as Obj;
  const rijEn = data.find((r) => r.sleutel === `en:${sleutel}`);
  if (!rijEn) return null;
  const en = (rijEn.waarde ?? {}) as Obj;

  let velden: Veld[];
  let met: (waarden: Obj, wis: string[]) => Obj;
  let paden: string[];
  let naam: string;
  if (sleutel === "homepage") {
    const standaard = await homepageStandaard();
    if (!standaard) return null;
    velden = homepageVelden(nl, en, standaard);
    met = (waarden, wis) => homepageMet(en, waarden as Parameters<typeof homepageMet>[1], wis);
    paden = ["/en", "layout"];
    naam = "Homepage";
  } else {
    const schema = await paginaSchema("nl");
    const def = schema.find((p) => p.sleutel === sleutel);
    if (!def) return null;
    velden = paginaVelden(def, nl, en);
    met = (waarden, wis) => {
      const uit: Obj = { ...en, ...waarden };
      for (const id of wis) delete uit[id];
      return uit;
    };
    const overal = def.groepen.some((g) => g.velden.some((v) => v.sleutel.startsWith("ui.")));
    paden = overal || sleutel === "algemeen" ? ["layout"] : def.pad ? [`/en${def.pad === "/" ? "" : def.pad}`, "layout"] : ["layout"];
    naam = def.titel;
  }
  return {
    velden,
    bron: (rijEn.vertaald_bron ?? {}) as Bron,
    paden,
    naam,
    async bewaar(waarden, wis, bron) {
      const verandert = wis.length > 0 || Object.keys(waarden).length > 0;
      const { error: fout } = await sb
        .from("pagina_inhoud")
        .update(verandert ? { waarde: met(waarden, wis), vertaald_bron: bron } : { vertaald_bron: bron })
        .eq("sleutel", `en:${sleutel}`)
        .select("sleutel")
        .single();
      mis(fout);
    },
  };
}

/** Vertaalt wat veranderd is en bewaart het. Geeft terug hoeveel velden er nieuw Engels kregen. */
async function voerUit(taak: Taak, sleutel: string): Promise<number> {
  const { nodig, wis, bron } = plan(taak.velden, taak.bron);
  const { waarden, klaar } = nodig.length ? await vertaalVelden(nodig, gatewayVertaler(sleutel)) : { waarden: {}, klaar: {} };
  const nieuweBron = { ...bron, ...klaar };
  if (!wis.length && !Object.keys(waarden).length && JSON.stringify(nieuweBron) === JSON.stringify(taak.bron)) return 0;
  await taak.bewaar(waarden, wis, nieuweBron);
  if (wis.length || Object.keys(waarden).length) await verversWebsite(taak.paden);
  return Object.keys(waarden).length;
}

export type Wat = { tabel: Tabel; id: string } | { pagina: string };

async function taakVoor(sb: SupabaseClient, wat: Wat): Promise<Taak | null> {
  if ("pagina" in wat) return paginaTaak(sb, wat.pagina);
  const { data } = await sb.from(wat.tabel).select("*").eq("id", wat.id).maybeSingle();
  return data ? rijTaak(sb, wat.tabel, data) : null;
}

/**
 * Na het opslaan, zonder het opslaan op te houden of te laten mislukken.
 * Geeft de toevoeging voor de melding in de opslaanbalk terug.
 */
export async function vertaalNaOpslaan(sb: SupabaseClient, wat: Wat): Promise<string> {
  const sleutel = await vertaalSleutel();
  // Zonder toegang (lokaal) staat het vertalen uit; de redactie hoeft daar niets van te merken.
  if (!sleutel) return "";
  after(async () => {
    try {
      const taak = await taakVoor(sb, wat);
      if (taak) await voerUit(taak, sleutel);
    } catch (fout) {
      console.error("Vertalen mislukt:", fout instanceof Error ? fout.message : "onbekende fout");
    }
  });
  return " · Engels volgt";
}

/** Alle teksten waarvan het Engels achterloopt. Pagina's alleen voor beheerders. */
export async function achterstand(sb: SupabaseClient, beheerder: boolean): Promise<Taak[]> {
  const tabellen = ["vacatures", "blog", "team"] as const;
  const [rijen, paginas] = await Promise.all([
    Promise.all(tabellen.map(async (tabel) => ({ tabel, data: (await sb.from(tabel).select("*")).data ?? [] }))),
    beheerder ? sb.from("pagina_inhoud").select("sleutel, waarde, vertaald_bron").then((r) => (r.data ?? []) as PaginaRij[]) : Promise.resolve([]),
  ]);
  const taken = (
    await Promise.all([
      ...rijen.flatMap(({ tabel, data }) => data.map((rij) => rijTaak(sb, tabel, rij))),
      ...paginas.filter((p) => !p.sleutel.startsWith("en:")).map((p) => paginaTaak(sb, p.sleutel, paginas).catch(() => null)),
    ])
  ).filter((t): t is Taak => t !== null);
  return taken.filter((t) => {
    const { nodig, wis } = plan(t.velden, t.bron);
    return nodig.length > 0 || wis.length > 0;
  });
}

/** Werkt de achterstand weg, tot de tijd bijna op is. */
export async function werkAchterstandWeg(sb: SupabaseClient, beheerder: boolean, sleutel: string) {
  const start = Date.now();
  let gelukt = 0;
  let mislukt = 0;
  let reden = "";
  const taken = await achterstand(sb, beheerder);
  for (const taak of taken) {
    if (Date.now() - start > 200_000) break;
    try {
      await voerUit(taak, sleutel);
      gelukt++;
    } catch (fout) {
      console.error("Vertalen mislukt:", fout instanceof Error ? fout.message : "onbekende fout");
      if (fout instanceof VertaalFout) reden = fout.message;
      if (++mislukt >= 3) break;
    }
  }
  return { gelukt, mislukt, reden, over: taken.length - gelukt };
}
