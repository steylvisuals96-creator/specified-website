/**
 * Waar de teksten staan: welke velden van een vacature, artikel, teamlid,
 * pagina of de homepage vertaald worden, en hoe het Engels terug wordt gezet.
 */
import { GROEPEN, lees } from "../homepage";
import type { PaginaDef } from "../paginas";
import type { Veld, Waarde } from "./kern";

export type Tabel = "vacatures" | "blog" | "team";
export type VeldVanRij = { id: string; label: string; soort: "tekst" | "tekstvak" | "lijst" | "doc"; max?: number };

export const RIJ_VELDEN: Record<Tabel, VeldVanRij[]> = {
  vacatures: [
    { id: "titel", label: "Title", soort: "tekst", max: 120 },
    { id: "locatie", label: "Location", soort: "tekst", max: 80 },
    { id: "beschrijving", label: "Description", soort: "doc" },
    { id: "vereisten", label: "Requirements", soort: "lijst", max: 200 },
    { id: "nice_to_have", label: "Nice to have", soort: "lijst", max: 200 },
    { id: "aanbod", label: "What we offer", soort: "lijst", max: 200 },
  ],
  blog: [
    { id: "titel", label: "Title", soort: "tekst", max: 160 },
    { id: "samenvatting", label: "Summary", soort: "tekstvak", max: 400 },
    { id: "inhoud", label: "Article", soort: "doc" },
    { id: "meta_titel", label: "SEO title", soort: "tekst", max: 70 },
    { id: "meta_beschrijving", label: "SEO description", soort: "tekstvak", max: 170 },
  ],
  team: [{ id: "bio", label: "Bio", soort: "tekstvak", max: 1200 }],
};

/** De kolom `en` van een rij. */
export type Engels = { velden?: Record<string, Waarde>; bron?: Record<string, string>; /** Het model dat het laatst vertaalde. */ model?: string };

export function rijVelden(tabel: Tabel, rij: Record<string, unknown>): Veld[] {
  const en = ((rij.en ?? {}) as Engels).velden ?? {};
  return RIJ_VELDEN[tabel].map((v) => ({
    id: v.id,
    soort: v.soort === "tekstvak" ? "tekst" : v.soort,
    nl: rij[v.id] as Waarde,
    en: en[v.id],
    max: v.max,
  }));
}

export function paginaVelden(nlDef: PaginaDef, nl: Record<string, unknown>, en: Record<string, unknown>): Veld[] {
  return nlDef.groepen
    .flatMap((g) => g.velden)
    .map((v) => ({
      id: v.sleutel,
      soort: v.soort === "tekstvak" ? "tekst" : v.soort,
      nl: nl[v.sleutel] as Waarde,
      standaard: v.standaard,
      en: en[v.sleutel] as Waarde,
      max: v.soort === "items" ? undefined : v.max,
      sleutels: v.soort === "items" ? Object.fromEntries(v.velden.filter((s) => s.sleutel !== "linkAdres").map((s) => [s.sleutel, s.max])) : undefined,
    }));
}

/* Homepage. Opgeslagen vorm: lib/homepage.ts. De standaardteksten komen van de website zelf
   (/api/pagina-schema, vorm van lib/website.ts daar: diensten[0], callouts als paren). */

const GEDEELD = ["contact.email", "contact.telefoon", "contact.linkedin"];
const standaardPad = (id: string) => id.replace(/^diensten_bedrijven\./, "diensten.0.").replace(/^diensten_engineers\./, "diensten.1.");
const namen = (v: unknown) => (Array.isArray(v) ? v.map((p) => (p as { naam?: string })?.naam ?? "").filter(Boolean) : []);
const LETTERS = ["S", "P", "E", "C", "I", "F", "I", "E", "D"];

export function homepageVelden(nl: Record<string, unknown>, en: Record<string, unknown>, standaard: Record<string, unknown>): Veld[] {
  const gewoon: Veld[] = GROEPEN.flatMap((g) => g.velden)
    .filter((v) => !GEDEELD.includes(v.sleutel))
    .map((v) => ({
      id: v.sleutel,
      soort: "tekst",
      nl: lees(nl, v.sleutel) as Waarde,
      standaard: (lees(standaard, standaardPad(v.sleutel)) as Waarde) ?? "",
      en: lees(en, v.sleutel) as Waarde,
      max: v.max,
    }));
  const callouts: Veld[] = LETTERS.flatMap((letter, i) =>
    (["label", "tekst"] as const).map((deel, d) => ({
      id: `callouts.${i}.${deel}`,
      soort: "tekst" as const,
      nl: lees(nl, `callouts.${i}.${deel}`) as Waarde,
      standaard: (lees(standaard, `callouts.${i}.${d}`) as Waarde) ?? "",
      en: lees(en, `callouts.${i}.${deel}`) as Waarde,
      max: deel === "label" ? 24 : 44,
      begin: deel === "label" ? letter : undefined,
    })),
  );
  const profielen: Veld = {
    id: "consultants.profielen",
    soort: "lijst",
    nl: namen(lees(nl, "consultants.profielen")),
    standaard: (lees(standaard, "consultants.profielen") as string[]) ?? [],
    en: namen(lees(en, "consultants.profielen")),
    max: 36,
  };
  return [...gewoon, ...callouts, profielen];
}

/** Zet vertaalde en gewiste velden in het opgeslagen object van de Engelse homepage. */
export function homepageMet(en: Record<string, unknown>, waarden: Record<string, Waarde>, wis: string[]): Record<string, unknown> {
  const uit = structuredClone(en) as Record<string, unknown>;
  const zet = (id: string, w: Waarde) => {
    if (id.startsWith("callouts.")) {
      const [, i, deel] = id.split(".");
      const rijen = (uit.callouts ??= Array.from({ length: 9 }, () => ({ label: "", tekst: "" }))) as Record<string, string>[];
      (rijen[Number(i)] ??= { label: "", tekst: "" })[deel] = (w as string) ?? "";
      return;
    }
    const pad = id.split(".");
    let o = uit;
    for (const k of pad.slice(0, -1)) o = (o[k] ??= {}) as Record<string, unknown>;
    const laatste = pad[pad.length - 1];
    if (w === undefined) delete o[laatste];
    else o[laatste] = id === "consultants.profielen" ? (w as string[]).map((naam) => ({ naam })) : w;
  };
  for (const id of wis) zet(id, undefined);
  for (const [id, w] of Object.entries(waarden)) zet(id, w);
  return uit;
}
