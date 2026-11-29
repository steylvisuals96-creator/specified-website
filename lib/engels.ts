import type { Taal } from "./taal";

/**
 * Het Engels van een rij uit het beheer (kolom `en`, automatisch vertaald).
 * Op de Engelse site vervangt elk gevuld veld het Nederlandse; wat nog niet
 * vertaald is, blijft Nederlands.
 */
export function metEngels<T extends object>(rij: T, taal: Taal): T {
  const velden = (rij as { en?: { velden?: Record<string, unknown> } }).en?.velden;
  if (taal !== "en" || !velden) return rij;
  const gevuld = Object.entries(velden).filter(([k, v]) => k in rij && v && (!Array.isArray(v) || v.length));
  return { ...rij, ...Object.fromEntries(gevuld) };
}

export const heeftEngels = (rij: object) => Boolean((rij as { en?: { velden?: { titel?: unknown } } }).en?.velden?.titel);
