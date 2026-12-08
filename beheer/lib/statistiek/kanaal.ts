/** Herkomst van een bezoek, afgeleid op de server bij het bewaren (Task 1 van het statistiekenplan). */
export type Kanaal = "google" | "linkedin" | "vacaturesite" | "campagne" | "rechtstreeks" | "andere";

export const KANAAL_LABEL: Record<Kanaal, string> = {
  google: "Google",
  linkedin: "LinkedIn",
  vacaturesite: "Vacaturesites",
  campagne: "Campagne",
  rechtstreeks: "Rechtstreeks",
  andere: "Andere sites",
};

const ZOEKMACHINES = [/(^|\.)google\.[a-z.]+$/, /(^|\.)bing\.com$/, /(^|\.)duckduckgo\.com$/, /(^|\.)ecosia\.org$/, /(^|\.)search\.yahoo\.com$/];
const LINKEDIN = [/(^|\.)linkedin\.com$/, /^lnkd\.in$/];
const VACATURESITES = [/(^|\.)indeed\.[a-z.]+$/, /(^|\.)stepstone\.be$/, /(^|\.)jobat\.be$/, /(^|\.)vdab\.be$/, /(^|\.)ictjob\.be$/];
const VACATURE_BRONNEN = new Set(["indeed", "stepstone", "jobat", "vdab", "ictjob"]);

const past = (host: string, lijst: RegExp[]) => lijst.some((r) => r.test(host));
const kaal = (host: string) => host.toLowerCase().replace(/^www\./, "");

export function kanaalVan(i: { verwijzerHost: string | null; utmSource: string | null; utmMedium: string | null; eigenHost: string }): Kanaal {
  const utm = i.utmSource?.trim().toLowerCase();
  if (utm) {
    if (utm === "linkedin") return "linkedin";
    if (VACATURE_BRONNEN.has(utm)) return "vacaturesite";
    return "campagne";
  }
  const host = i.verwijzerHost?.trim().toLowerCase();
  if (!host || kaal(host) === kaal(i.eigenHost)) return "rechtstreeks";
  if (past(host, ZOEKMACHINES)) return "google";
  if (past(host, LINKEDIN)) return "linkedin";
  if (past(host, VACATURESITES)) return "vacaturesite";
  return "andere";
}
