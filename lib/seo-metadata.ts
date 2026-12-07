import type { Metadata } from "next";
import { LEEST_UIT_SUPABASE, supabaseLees } from "./beheer";
import { SITE_URL } from "./site";

/** Standaardbeeld voor delen (app/opengraph-image.jpg, 1200 × 630). */
const DEELBEELD = {
  url: "/opengraph-image.jpg",
  width: 1200,
  height: 630,
  alt: "Specified: engineering consultancy uit Kontich. We engineer possibilities.",
};

/** Google toont ongeveer 155 tot 160 tekens: langer wordt op een woordgrens ingekort. */
const MAX_BESCHRIJVING = 158;
export function kortBeschrijving(t?: string | null) {
  if (!t) return undefined;
  const schoon = t.replace(/\s+/g, " ").trim();
  if (schoon.length <= MAX_BESCHRIJVING) return schoon;
  const knip = schoon.slice(0, MAX_BESCHRIJVING - 1);
  return `${knip.slice(0, knip.lastIndexOf(" ")).replace(/[,;:.\s]+$/, "")}…`;
}

const tekst = (v: unknown) => (typeof v === "string" ? v : typeof v === "object" && v && "absolute" in v ? String((v as { absolute: string }).absolute) : undefined);

/**
 * Vult Open Graph en Twitter aan op basis van titel, beschrijving en canonical.
 * Nodig omdat Next `openGraph` van de layout niet samenvoegt maar vervangt: zonder
 * dit kreeg elke pagina de og:url van de homepage en geen deelbeeld (2026-12-06).
 * Wat de pagina zelf meegeeft (blogcover, type article) gaat voor.
 */
export function metDelen(meta: Metadata): Metadata {
  const canonical = meta.alternates?.canonical;
  const pad = typeof canonical === "string" ? canonical : canonical instanceof URL ? canonical.pathname : undefined;
  const en = pad === "/en" || !!pad?.startsWith("/en/");
  const titel = tekst(meta.title);
  const beschrijving = kortBeschrijving(meta.description);
  const og = (meta.openGraph ?? {}) as Record<string, unknown>;
  const beelden = og.images ?? [DEELBEELD];
  return {
    ...meta,
    ...(beschrijving ? { description: beschrijving } : {}),
    openGraph: {
      type: "website",
      siteName: "Specified",
      locale: en ? "en_US" : "nl_BE",
      alternateLocale: en ? "nl_BE" : "en_US",
      ...(titel ? { title: titel } : {}),
      ...(beschrijving ? { description: beschrijving } : {}),
      ...(pad ? { url: `${SITE_URL}${pad === "/" ? "" : pad}` } : {}),
      ...og,
      ...(typeof og.description === "string" ? { description: kortBeschrijving(og.description) } : {}),
      images: beelden,
    } as Metadata["openGraph"],
    twitter: {
      card: "summary_large_image",
      ...(titel ? { title: titel } : {}),
      ...(beschrijving ? { description: beschrijving } : {}),
      images: beelden,
    } as Metadata["twitter"],
  };
}

export async function paginaMetadata(pad: string, standaard: Metadata): Promise<Metadata> {
  if (!LEEST_UIT_SUPABASE) return metDelen(standaard);
  try {
    const [meta] = await supabaseLees<{ titel: string; beschrijving: string }>(
      `seo_metadata?select=titel,beschrijving&pad=eq.${encodeURIComponent(pad)}&limit=1`,
    );
    return metDelen(meta ? { ...standaard, title: meta.titel, description: meta.beschrijving } : standaard);
  } catch {
    return metDelen(standaard);
  }
}

/** BreadcrumbList voor zoekmachines: [naam, pad] van home tot de huidige pagina. */
export function kruimelpad(stappen: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: stappen.map(([name, pad], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE_URL}${pad === "/" ? "" : pad}` })),
  };
}

/** Een JSON-LD-object als veilige scripttekst (< geëscaped). */
export const jsonLdTekst = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
