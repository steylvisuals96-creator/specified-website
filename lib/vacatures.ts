import { LEEST_UIT_SUPABASE, supabaseLees } from "./beheer";
import { tiptapAlineas } from "./richtekst";
import { LOCALE, type Taal } from "./taal";
import { heeftEngels, metEngels } from "./engels";

/**
 * Vacatures uit de CMS, op één plek: de homepage, de lijst en de pagina per
 * vacature lezen dezelfde vorm. Salaris wordt bewust niet doorgegeven
 * (keuze Specified, invullijst 2026-11-12).
 */
export type Vacature = {
  id: string;
  slug: string;
  titel: string;
  vakgebied: string;
  locatie: string;
  uren: string;
  /** voltijds, deeltijds of beide (voor Google for Jobs). */
  urenCode: string;
  contract: string;
  ervaring: string;
  opleiding: string;
  talen: string[];
  /** ISO-datum van plaatsing. */
  geplaatst?: string;
  /** ISO-datum van de laatste wijziging door de redactie (voor de sitemap). */
  gewijzigd?: string;
  ingevuld: boolean;
  beschrijving: string[];
  profiel: string[];
  niceToHave: string[];
  aanbod: string[];
  /** Er is een Engelse versie van deze vacature. */
  heeftEngels?: boolean;
};

type Labels = Record<"vakgebied" | "contract" | "uren" | "ervaring" | "opleiding" | "taal", Record<string, string>> & { regio: string };

/** De labels bij de codes uit het beheer, per taal. De inhoud van een vacature blijft in de taal waarin ze geschreven is. */
const LABELS: Record<Taal, Labels> = {
  nl: {
    vakgebied: {
      civiel: "Civiele techniek",
      elektro: "Elektrotechniek",
      automatisering: "Automatisering",
      werktuig: "Werktuigbouwkunde",
      bouw: "Bouw en infrastructuur",
      industrie: "Industrie en productie",
      energie: "Energie",
      it: "IT en software",
      projectmanagement: "Projectmanagement",
    },
    contract: { vast: "Vast", interim: "Interim", freelance: "Freelance", student: "Student" },
    uren: { voltijds: "Voltijds", deeltijds: "Deeltijds", beide: "Voltijds of deeltijds" },
    ervaring: {
      junior: "Junior (0 tot 2 jaar)",
      medior: "Medior (2 tot 5 jaar)",
      senior: "Senior (5+ jaar)",
      lead: "Lead of expert",
    },
    opleiding: {
      secundair: "Secundair onderwijs",
      graduaat: "Graduaat",
      bachelor: "Bachelor",
      master: "Master",
      geen: "Geen diplomavereiste",
    },
    taal: { nl: "Nederlands", en: "Engels", fr: "Frans", de: "Duits" },
    regio: "Vlaanderen",
  },
  en: {
    vakgebied: {
      civiel: "Civil engineering",
      elektro: "Electrical engineering",
      automatisering: "Automation",
      werktuig: "Mechanical engineering",
      bouw: "Construction and infrastructure",
      industrie: "Industry and manufacturing",
      energie: "Energy",
      it: "IT and software",
      projectmanagement: "Project management",
    },
    contract: { vast: "Permanent", interim: "Interim", freelance: "Freelance", student: "Student" },
    uren: { voltijds: "Full-time", deeltijds: "Part-time", beide: "Full-time or part-time" },
    ervaring: {
      junior: "Junior (0 to 2 years)",
      medior: "Medior (2 to 5 years)",
      senior: "Senior (5+ years)",
      lead: "Lead or expert",
    },
    opleiding: {
      secundair: "Secondary education",
      graduaat: "Associate degree",
      bachelor: "Bachelor",
      master: "Master",
      geen: "No degree required",
    },
    taal: { nl: "Dutch", en: "English", fr: "French", de: "German" },
    regio: "Flanders",
  },
};

const label = (tabel: Record<string, string>, v: unknown): string =>
  typeof v === "string" && v ? tabel[v] ?? v : "";

export function slugify(tekst: string): string {
  return tekst
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

const UUID_ACHTERAAN = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Een rij uit het beheer (Supabase, tabel vacatures). Salaris staat daar in een aparte, afgeschermde tabel. */
export type SupabaseVacature = {
  id: string;
  slug: string;
  titel: string;
  vakgebied: string;
  contract: string;
  status: string;
  locatie: string;
  ervaring: string | null;
  uren: string | null;
  opleiding: string | null;
  talen: string[];
  beschrijving: unknown;
  vereisten: string[];
  nice_to_have: string[];
  aanbod: string[];
  geplaatst_op: string | null;
  aangemaakt: string;
  gewijzigd?: string;
  en?: { velden?: Record<string, unknown> };
};

const KOLOMMEN =
  "id,slug,titel,vakgebied,contract,status,locatie,ervaring,uren,opleiding,talen,beschrijving,vereisten,nice_to_have,aanbod,geplaatst_op,aangemaakt,gewijzigd,en";

const schoneLijst = (l: unknown): string[] => (Array.isArray(l) ? l.filter((x): x is string => typeof x === "string" && Boolean(x.trim())).map((x) => x.trim()) : []);

export function vormSupabase(rij: SupabaseVacature, taal: Taal = "nl"): Vacature {
  const L = LABELS[taal];
  const v = metEngels(rij, taal);
  return {
    heeftEngels: heeftEngels(rij),
    id: v.id,
    slug: v.slug,
    titel: v.titel.trim() || "Vacature",
    vakgebied: label(L.vakgebied, v.vakgebied),
    locatie: v.locatie?.trim() || L.regio,
    uren: label(L.uren, v.uren),
    urenCode: v.uren ?? "",
    contract: label(L.contract, v.contract),
    ervaring: label(L.ervaring, v.ervaring),
    opleiding: label(L.opleiding, v.opleiding),
    talen: schoneLijst(v.talen).map((t) => label(L.taal, t)).filter(Boolean),
    geplaatst: v.geplaatst_op || v.aangemaakt || undefined,
    gewijzigd: v.gewijzigd,
    ingevuld: v.status === "ingevuld",
    beschrijving: tiptapAlineas(v.beschrijving),
    profiel: schoneLijst(v.vereisten),
    niceToHave: schoneLijst(v.nice_to_have),
    aanbod: schoneLijst(v.aanbod),
  };
}

/**
 * Open vacatures eerst, ingevulde erna (die blijven zichtbaar als ingevuld).
 * De database geeft anoniem alleen terug wat op de website mag staan.
 */
export async function getVacatures(limiet = 100, taal: Taal = "nl"): Promise<Vacature[]> {
  if (!LEEST_UIT_SUPABASE) return [];
  try {
    // RLS geeft anoniem alleen zichtbare vacatures met status actief of ingevuld.
    const rijen = await supabaseLees<SupabaseVacature>(`vacatures?select=${KOLOMMEN}&order=aangemaakt.desc&limit=${limiet}`);
    const lijst = rijen.map((r) => vormSupabase(r, taal));
    return [...lijst.filter((v) => !v.ingevuld), ...lijst.filter((v) => v.ingevuld)];
  } catch {
    return [];
  }
}

/**
 * Eén vacature op haar adres. Geeft null als ze niet (meer) bestaat of niet
 * zichtbaar is. Is de database onbereikbaar, dan gooit dit een fout: zo blijft
 * de laatst gebouwde pagina staan in plaats van een 404 die een minuut blijft
 * hangen.
 */
export async function getVacature(slug: string, taal: Taal = "nl"): Promise<Vacature | null> {
  if (!/^[a-z0-9-]{1,140}$/i.test(slug)) return null;
  const id = slug.match(UUID_ACHTERAAN)?.[0];
  if (!LEEST_UIT_SUPABASE) return null;
  // Gooit bij een onbereikbare database: dan blijft de laatst gebouwde pagina staan.
  const filter = id ? `or=(slug.eq.${encodeURIComponent(slug)},id.eq.${id})` : `slug=eq.${encodeURIComponent(slug)}`;
  const [rij] = await supabaseLees<SupabaseVacature>(`vacatures?select=${KOLOMMEN}&${filter}&limit=1`);
  return rij ? vormSupabase(rij, taal) : null;
}

export function datumVoluit(iso?: string, taal: Taal = "nl"): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(LOCALE[taal], { day: "numeric", month: "long", year: "numeric" });
}
