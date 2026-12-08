/**
 * Leads en contacten: twee pipelines, één tabel (public.leads, migratie 20261206_01).
 * De fasen moeten gelijk blijven met de check leads_fase_per_soort in de database.
 */
export const SOORTEN = { bedrijf: "Bedrijven", kandidaat: "Kandidaten" } as const;
export type Soort = keyof typeof SOORTEN;

export const FASEN = {
  bedrijf: {
    nieuw: "Nieuw",
    contact: "Contact gelegd",
    gesprek: "Behoefte besproken",
    voorstel: "Voorstel gedaan",
    gewonnen: "Gewonnen",
    verloren: "Verloren",
  },
  kandidaat: {
    nieuw: "Nieuw",
    screening: "Screening",
    gesprek: "Gesprek",
    voorgesteld: "Voorgesteld aan klant",
    geplaatst: "Geplaatst",
    afgewezen: "Afgewezen",
  },
} as const satisfies Record<Soort, Record<string, string>>;

/** Fasen waarin een lead afgesloten is: niet meer op te volgen. */
export const AFGESLOTEN = new Set(["gewonnen", "verloren", "geplaatst", "afgewezen"]);
/** Toon van het etiket per fase. */
export const faseToon = (fase: string) =>
  fase === "gewonnen" || fase === "geplaatst" ? "goed" : fase === "verloren" || fase === "afgewezen" ? "uit" : fase === "nieuw" ? "let-op" : undefined;

export const BRONNEN = {
  contact: "Contactformulier",
  aanvraag: "Aanvraag consultant",
  sollicitatie: "Sollicitatie",
  open: "Open sollicitatie",
  handmatig: "Zelf toegevoegd",
} as const;
export type Bron = keyof typeof BRONNEN;
/** Antwoord op "Hoe kwam deze lead bij ons?" voor leads die je zelf toevoegt. */
export const HERKOMST_HANDMATIG = {
  linkedin: "LinkedIn",
  netwerk: "Netwerk of doorverwijzing",
  beurs: "Beurs of event",
  telefoon: "Telefoon",
  vacaturesite: "Vacaturesite",
  andere: "Andere",
} as const satisfies Record<string, string>;
export type HerkomstHandmatig = keyof typeof HERKOMST_HANDMATIG;
export const isHerkomstHandmatig = (v: unknown): v is HerkomstHandmatig => typeof v === "string" && Object.hasOwn(HERKOMST_HANDMATIG, v);

/** Welke pipeline een formulier van de website voedt. */
export const SOORT_VAN_BRON: Record<Exclude<Bron, "handmatig">, Soort> = {
  contact: "bedrijf",
  aanvraag: "bedrijf",
  sollicitatie: "kandidaat",
  open: "kandidaat",
};

/**
 * Bewaartermijn voor kandidaten: zoveel maanden na de laatste activiteit
 * (wijziging, fase, notitie) verwijdert de dagelijkse cron de lead en het cv.
 * Voorlopige waarde; Specified beslist en de privacyverklaring moet ze noemen.
 */
export const BEWAAR_KANDIDATEN_MAANDEN = 24;

export const isSoort = (v: unknown): v is Soort => v === "bedrijf" || v === "kandidaat";
export const isFase = (soort: Soort, fase: string) => Object.hasOwn(FASEN[soort], fase);
export const faseLabel = (soort: string, fase: string) =>
  isSoort(soort) ? (FASEN[soort] as Record<string, string>)[fase] ?? fase : fase;

/** Datum van vandaag in Brussel, als YYYY-MM-DD. */
export const vandaag = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Brussels" });

export function opvolgStand(op: string | null, fase: string): "achterstallig" | "vandaag" | "gepland" | null {
  if (!op || AFGESLOTEN.has(fase)) return null;
  const nu = vandaag();
  return op < nu ? "achterstallig" : op === nu ? "vandaag" : "gepland";
}

export const korteDatum = (d: string) =>
  new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("nl-BE", { day: "numeric", month: "short", timeZone: "Europe/Brussels" });

export const leadDatum = (d: string) =>
  new Date(d).toLocaleString("nl-BE", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Brussels" });
