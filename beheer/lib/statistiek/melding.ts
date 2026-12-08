/**
 * Meldingen van de website (via de route /api/m van de website naar /api/meting in het beheer).
 * Alles wordt hier strikt gecontroleerd: wat niet klopt, wordt niet bewaard.
 */
export const KLIKKEN = ["telefoon", "email", "linkedin", "solliciteer", "formulier_open", "formulier_verstuurd"] as const;
export const VITALS = ["LCP", "INP", "CLS", "FCP", "TTFB"] as const;
export type Klik = (typeof KLIKKEN)[number];
export type Vital = (typeof VITALS)[number];

export type Melding =
  | { soort: "weergave"; pad: string; taal: "nl" | "en"; verwijzer: string | null; utm: { source: string | null; medium: string | null; campaign: string | null } }
  | { soort: "klik"; klik: Klik; pad: string }
  | { soort: "vital"; naam: Vital; waarde: number; pad: string };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Pad zonder querystring of anker; alleen een lokaal pad van hoogstens 300 tekens. */
function leesPad(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const pad = v.split(/[?#]/, 1)[0];
  if (!pad.startsWith("/") || pad.startsWith("//") || pad.length > 300 || /[\s\\]/.test(pad)) return null;
  return pad;
}

/** Alleen de host van de verwijzer. */
function leesVerwijzer(v: unknown): string | null {
  if (typeof v !== "string" || !v) return null;
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:" ? u.hostname.toLowerCase().slice(0, 200) : null;
  } catch {
    return null;
  }
}

/** UTM-waarde: leeg wordt null, te lang maakt de melding ongeldig (undefined). */
function leesUtm(v: unknown): string | null | undefined {
  if (v === undefined || v === null || v === "") return null;
  if (typeof v !== "string" || v.length > 100) return undefined;
  return v.trim().toLowerCase() || null;
}

export function leesMelding(ruw: unknown): Melding | null {
  if (!isObject(ruw)) return null;
  const pad = leesPad(ruw.pad);
  if (!pad) return null;
  if (ruw.soort === "weergave") {
    if (ruw.taal !== "nl" && ruw.taal !== "en") return null;
    const utm = isObject(ruw.utm) ? ruw.utm : {};
    const source = leesUtm(utm.source), medium = leesUtm(utm.medium), campaign = leesUtm(utm.campaign);
    if (source === undefined || medium === undefined || campaign === undefined) return null;
    return { soort: "weergave", pad, taal: ruw.taal, verwijzer: leesVerwijzer(ruw.verwijzer), utm: { source, medium, campaign } };
  }
  if (ruw.soort === "klik") {
    return (KLIKKEN as readonly unknown[]).includes(ruw.klik) ? { soort: "klik", klik: ruw.klik as Klik, pad } : null;
  }
  if (ruw.soort === "vital") {
    const w = ruw.waarde;
    if (!(VITALS as readonly unknown[]).includes(ruw.naam) || typeof w !== "number" || !Number.isFinite(w) || w < 0 || w > 120000) return null;
    return { soort: "vital", naam: ruw.naam as Vital, waarde: w, pad };
  }
  return null;
}

export type EersteBezoek = {
  kanaal: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  verwijzer: string | null;
  pad: string | null;
};

export type Herkomst = {
  herkomst_kanaal: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  herkomst_verwijzer: string | null;
  herkomst_landingspagina: string | null;
};

/** Herkomstkolommen van een lead uit het eerste bezoek van die dag; zonder bezoek "onbekend". */
export function herkomstVoorLead(r: EersteBezoek | null): Herkomst {
  return {
    herkomst_kanaal: r?.kanaal || "onbekend",
    utm_source: r?.utm_source ?? null,
    utm_medium: r?.utm_medium ?? null,
    utm_campaign: r?.utm_campaign ?? null,
    herkomst_verwijzer: r?.verwijzer ?? null,
    herkomst_landingspagina: r?.pad ?? null,
  };
}
