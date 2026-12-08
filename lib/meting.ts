/**
 * Eigen bezoekersmeting zonder cookies (ontwerp docs/superpowers/specs/2026-12-08-statistieken-design.md).
 * Pure functies, zonder imports, zodat ze ook in node:test draaien.
 */
export const NIET_METEN_KEY = "specified-niet-meten";
/** Naam van het revisietabblad dat het beheer opent (zie components/RevisieModus.tsx). */
const REVISIEVENSTER = "specified-revisie";

export const KLIKKEN = ["telefoon", "email", "linkedin", "solliciteer", "formulier_open", "formulier_verstuurd"] as const;
export type Klik = (typeof KLIKKEN)[number];

export function metingHosts(waarde: string | undefined): string[] {
  const lijst = (waarde ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  return lijst.length ? lijst : ["specified.be", "www.specified.be"];
}

export function magMeten(o: { host: string; inFrame: boolean; vensterNaam: string; webdriver: boolean; uitgesloten: boolean; hosts: string[] }): boolean {
  if (o.inFrame || o.vensterNaam === REVISIEVENSTER || o.webdriver || o.uitgesloten) return false;
  return o.hosts.includes(o.host.toLowerCase());
}

const FORMULIEREN = /^\/(en\/)?(contact|open-sollicitatie|open-application)\/?$/;

export function klikSoort(a: { href: string; dataMeet: string | null }): Klik | null {
  if (a.dataMeet) return (KLIKKEN as readonly string[]).includes(a.dataMeet) ? (a.dataMeet as Klik) : null;
  const href = a.href.trim();
  if (href.startsWith("tel:")) return "telefoon";
  if (href.startsWith("mailto:")) return "email";
  if (/^https?:\/\/([a-z0-9-]+\.)*linkedin\.com(\/|$)/i.test(href)) return "linkedin";
  if (href.endsWith("#solliciteer")) return "solliciteer";
  const pad = href.split(/[?#]/, 1)[0];
  if (FORMULIEREN.test(pad)) return "formulier_open";
  return null;
}

/** Pad van de navigatie waar een web-vitals-meting bij hoort (metric.navigationURL), anders het huidige pad. */
export function vitalPad(navigationURL: string | undefined, huidig: string): string {
  if (!navigationURL) return huidig;
  try {
    return new URL(navigationURL).pathname;
  } catch {
    return huidig;
  }
}
