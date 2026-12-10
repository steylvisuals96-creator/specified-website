import { LEEST_UIT_SUPABASE, mediaUrl, supabaseLees } from "./beheer";
import { tiptapNaarHtml } from "./richtekst";
import { LOCALE, type Taal } from "./taal";
import { heeftEngels, metEngels } from "./engels";
import type { CmsArtikel } from "./cms-vormen";

export type BlogPost = {
  id: string;
  titel: string;
  slug: string;
  samenvatting?: string;
  publicatiedatum?: string;
  coverUrl?: string;
  auteurNaam?: string;
  inhoudHtml: string;
  metaTitel?: string;
  metaBeschrijving?: string;
  /** Er is een Engelse versie van dit artikel. */
  heeftEngels?: boolean;
};

/* ── Data ophalen ─────────────────────────────────────────── */

/** Het artikel zoals het beheer het naar het live voorbeeld stuurt. */
export function mapPost(d: CmsArtikel): BlogPost {
  const coverUrl = (d.cover?.url as string | undefined) ?? (d.cover_url as string | undefined) ?? undefined;
  const auteur = typeof d.auteur === "object" && d.auteur
    ? [d.auteur.voornaam, d.auteur.achternaam].filter(Boolean).join(" ") || d.auteur.naam
    : undefined;

  return {
    id: d.id,
    titel: d.titel,
    slug: d.slug,
    samenvatting: d.samenvatting,
    publicatiedatum: d.publicatiedatum,
    coverUrl,
    auteurNaam: auteur,
    inhoudHtml: d.inhoud ? tiptapNaarHtml(d.inhoud) : "",
    metaTitel: d.meta_titel,
    metaBeschrijving: d.meta_beschrijving,
  };
}

/* ── Beheer (Supabase) ─────────────────────────────── */

type SupabaseArtikel = {
  id: string;
  slug: string;
  titel: string;
  samenvatting: string;
  publicatiedatum: string;
  cover_id: string | null;
  cover_url: string | null;
  inhoud: unknown;
  meta_titel: string;
  meta_beschrijving: string;
  auteur: { voornaam: string; achternaam: string } | null;
  en?: { velden?: Record<string, unknown> };
};

const BLOG_KOLOMMEN = "id,slug,titel,samenvatting,publicatiedatum,cover_id,cover_url,inhoud,meta_titel,meta_beschrijving,en,auteur:auteur_id(voornaam,achternaam)";

function mapSupabase(rij: SupabaseArtikel, taal: Taal): BlogPost {
  const a = metEngels(rij, taal);
  return {
    heeftEngels: heeftEngels(rij),
    id: a.id,
    titel: a.titel,
    slug: a.slug,
    samenvatting: a.samenvatting || undefined,
    publicatiedatum: a.publicatiedatum,
    coverUrl: mediaUrl(a.cover_id) ?? (a.cover_url && /^https:\/\//i.test(a.cover_url) ? a.cover_url : undefined),
    auteurNaam: a.auteur ? `${a.auteur.voornaam} ${a.auteur.achternaam}`.trim() : undefined,
    inhoudHtml: tiptapNaarHtml(a.inhoud),
    metaTitel: a.meta_titel || undefined,
    metaBeschrijving: a.meta_beschrijving || undefined,
  };
}

export async function getBlogPosts(taal: Taal = "nl"): Promise<BlogPost[]> {
  if (!LEEST_UIT_SUPABASE) return [];
  try {
    // RLS geeft anoniem alleen gepubliceerde artikels met een datum tot vandaag.
    return (await supabaseLees<SupabaseArtikel>(`blog?select=${BLOG_KOLOMMEN}&order=publicatiedatum.desc&limit=50`)).map((a) => mapSupabase(a, taal));
  } catch {
    return [];
  }
}

export async function getBlogPost(slug: string, taal: Taal = "nl"): Promise<BlogPost | null> {
  if (!LEEST_UIT_SUPABASE || !/^[a-z0-9-]{1,140}$/.test(slug)) return null;
  try {
    const [a] = await supabaseLees<SupabaseArtikel>(`blog?select=${BLOG_KOLOMMEN}&slug=eq.${slug}&limit=1`);
    return a ? mapSupabase(a, taal) : null;
  } catch {
    return null;
  }
}

export function formatDatum(iso?: string, taal: Taal = "nl"): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString(LOCALE[taal], { day: "numeric", month: "long", year: "numeric" });
  } catch {
    return "";
  }
}

