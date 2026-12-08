import "server-only";
import { unstable_cache } from "next/cache";
import { seoConfig } from "../seo/config";
import { googleToken, providerJson, type GoogleKoppeling } from "../seo/onderzoek";
import type { Periode } from "./periode";

/**
 * Zoekcijfers uit Google Search Console (alleen België), voor het tabblad Google.
 * Zes uur gecachet per periode: Google ververst de cijfers hooguit een paar keer per dag.
 */
export type Rij = { sleutel: string; klikken: number; vertoningen: number; ctr: number; positie: number };
export type Googlecijfers =
  | { gekoppeld: false }
  | { gekoppeld: true; fout: string }
  | { gekoppeld: true; fout?: undefined; totaal: Omit<Rij, "sleutel">; zoektermen: Rij[]; paginas: Rij[] };

type GoogleRij = { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number };
const ZES_UUR = 6 * 60 * 60;

async function vraag(google: GoogleKoppeling, toegang: string, van: string, tot: string, dimensie?: "query" | "page") {
  const data = await providerJson<{ rows?: GoogleRij[] }>(
    "Google Search Console",
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(google.property)}/searchAnalytics/query`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${toegang}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        startDate: van,
        endDate: tot,
        type: "web",
        dimensions: dimensie ? [dimensie] : [],
        rowLimit: 25,
        dimensionFilterGroups: [{ filters: [{ dimension: "country", operator: "equals", expression: "bel" }] }],
      }),
    },
    12_000,
  );
  return (data.rows ?? [])
    .filter((r) => [r.clicks, r.impressions, r.ctr, r.position].every(Number.isFinite))
    .map((r) => ({ sleutel: r.keys?.[0] ?? "", klikken: r.clicks, vertoningen: r.impressions, ctr: r.ctr, positie: r.position }));
}

/** Gooit bij een fout, zodat unstable_cache geen fout bewaart; haalGoogle vangt die op. */
const gecachet = unstable_cache(
  async (property: string, van: string, tot: string) => {
    const google = seoConfig().google;
    if (!google || google.property !== property) throw new Error("Search Console is niet gekoppeld.");
    const toegang = await googleToken(google);
    const [totaal, zoektermen, paginas] = await Promise.all([
      vraag(google, toegang, van, tot),
      vraag(google, toegang, van, tot, "query"),
      vraag(google, toegang, van, tot, "page"),
    ]);
    const t = totaal[0];
    return {
      totaal: { klikken: t?.klikken ?? 0, vertoningen: t?.vertoningen ?? 0, ctr: t?.ctr ?? 0, positie: t?.positie ?? 0 },
      zoektermen,
      paginas: paginas.map((r) => {
        try {
          return { ...r, sleutel: decodeURI(new URL(r.sleutel).pathname) };
        } catch {
          return r;
        }
      }),
    };
  },
  ["statistiek-google"],
  { revalidate: ZES_UUR },
);

export async function haalGoogle(p: Periode): Promise<Googlecijfers> {
  const google = seoConfig().google;
  if (!google) return { gekoppeld: false };
  try {
    return { gekoppeld: true, ...(await gecachet(google.property, p.van, p.tot)) };
  } catch (fout) {
    console.error("[statistieken] Google", fout instanceof Error ? fout.message : fout);
    return { gekoppeld: true, fout: "Google Search Console gaf nu geen antwoord. Probeer het later opnieuw." };
  }
}
