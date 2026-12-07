import type { Metadata } from "next";
import { jsonLdTekst, kruimelpad, metDelen } from "@/lib/seo-metadata";
import { notFound, permanentRedirect } from "next/navigation";
import VacatureWeergave from "@/components/paginas/VacatureWeergave";
import { getSettings } from "@/lib/settings";
import { SITE_URL } from "@/lib/site";
import { getVacature, getVacatures, type Vacature } from "@/lib/vacatures";
import { huidigeTaal } from "@/lib/taal-server";
import { lokaalPad } from "@/lib/taal";

export const revalidate = 60;

export async function generateStaticParams() {
  return (await getVacatures()).map((v) => ({ slug: v.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const taal = await huidigeTaal();
  const v = await getVacature(slug, taal);
  if (!v) return { title: taal === "en" ? "Job not found | Specified" : "Vacature niet gevonden | Specified" };
  const standaard = taal === "en" ? `Job ${v.titel} at Specified in ${v.locatie}.` : `Vacature ${v.titel} bij Specified in ${v.locatie}.`;
  const beschrijving = v.beschrijving[0] ?? standaard; // metDelen kort in op een woordgrens
  return metDelen({
    title: `${v.titel}, ${v.locatie} | Specified`,
    description: beschrijving,
    // Met een vertaling is de Engelse pagina een eigen pagina; anders is de Nederlandse de echte.
    alternates: {
      canonical: taal === "en" && v.heeftEngels ? lokaalPad("en", `/vacatures/${v.slug}`) : `/vacatures/${v.slug}`,
      // Zonder vertaling is er geen Engelse pagina om naar te verwijzen.
      languages: v.heeftEngels ? { "nl-BE": `/vacatures/${v.slug}`, en: lokaalPad("en", `/vacatures/${v.slug}`) } : undefined,
    },
    // Een ingevulde vacature blijft bereikbaar, maar hoort niet meer in Google.
    robots: v.ingevuld ? { index: false } : undefined,
    openGraph: { type: "website", title: v.titel, description: beschrijving, url: `${SITE_URL}${lokaalPad(taal, `/vacatures/${v.slug}`)}` },
  });
}

const escapeHtml = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Gegevens voor Google for Jobs. Alleen voor open vacatures. */
function jobPosting(v: Vacature) {
  const lijst = (kop: string, punten: string[]) =>
    punten.length ? `<p><strong>${kop}</strong></p><ul>${punten.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>` : "";
  // Google wil ervaring en opleiding ook in de omschrijving zelf.
  const kenmerken = [
    v.ervaring && `Ervaring: ${v.ervaring}`,
    v.opleiding && `Opleiding: ${v.opleiding}`,
    v.talen.length > 0 && `Talen: ${v.talen.join(", ")}`,
  ].filter((k): k is string => Boolean(k));
  // "Antwerpen / Gent / Brussel" zijn drie plaatsen. Geen gewest erbij: Brussel ligt niet in Vlaanderen.
  const adres = (deel: Record<string, string>) => ({ "@type": "Place", address: { "@type": "PostalAddress", ...deel, addressCountry: "BE" } });
  const plaatsen = v.locatie.split("/").map((s) => s.trim()).filter(Boolean);
  const uren = v.urenCode === "deeltijds" ? ["PART_TIME"] : v.urenCode === "voltijds" ? ["FULL_TIME"] : v.urenCode ? ["FULL_TIME", "PART_TIME"] : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: v.titel,
    description:
      v.beschrijving.map((a) => `<p>${escapeHtml(a)}</p>`).join("") +
      lijst("Jouw profiel", v.profiel) +
      lijst("Nice to have", v.niceToHave) +
      lijst("Wat we bieden", v.aanbod) +
      lijst("Kenmerken", kenmerken),
    identifier: { "@type": "PropertyValue", name: "Specified", value: v.id },
    ...(v.geplaatst ? { datePosted: v.geplaatst.slice(0, 10) } : {}),
    ...(uren ? { employmentType: uren } : {}),
    hiringOrganization: {
      "@type": "Organization",
      name: "Specified",
      sameAs: SITE_URL,
    },
    // Zonder locatie in het beheer staat er "Vlaanderen" (lib/vacatures.ts): dat is een gewest, geen gemeente.
    jobLocation: plaatsen.map((p) => adres(p === "Vlaanderen" ? { addressRegion: p } : { addressLocality: p })),
    ...(v.vakgebied ? { industry: v.vakgebied } : {}),
    directApply: true,
    url: `${SITE_URL}/vacatures/${v.slug}`,
  };
}

export default async function VacaturePagina({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const taal = await huidigeTaal();
  const [v, settings] = await Promise.all([getVacature(slug, taal), getSettings(taal)]);
  if (!v) notFound();
  // Titel gewijzigd in de CMS: het oude adres verwijst door naar het nieuwe.
  if (v.slug !== slug) permanentRedirect(lokaalPad(taal, `/vacatures/${v.slug}`));

  return (
    <VacatureWeergave
      v={v}
      taal={taal}
      footer={{ linkedin: settings.linkedin, footerTekst: settings.footer_tekst }}
      voorKop={
        <>
          {/* Google for Jobs alleen op de Nederlandse pagina: één vacature, één vermelding. */}
          {!v.ingevuld && taal === "nl" && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdTekst(jobPosting(v)) }} />}
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: jsonLdTekst(
                kruimelpad([
                  ["Specified", lokaalPad(taal, "/")],
                  [taal === "en" ? "Jobs" : "Vacatures", lokaalPad(taal, "/vacatures")],
                  [v.titel, lokaalPad(taal, `/vacatures/${v.slug}`)],
                ]),
              ),
            }}
          />
        </>
      }
    />
  );
}
