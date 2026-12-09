import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Paginakop from "@/components/Paginakop";
import LinkDelen from "@/components/LinkDelen";
import LinkedInConcept from "@/components/LinkedInConcept";
import VacatureFormulier from "@/components/VacatureFormulier";
import VerwijderKnop from "@/components/VerwijderKnop";
import EngelsPaneel from "@/components/EngelsPaneel";
import TaalTabs from "@/components/TaalTabs";
import { leesTaal } from "@/lib/taal";
import { vereisSessie, zietTechniek } from "@/lib/sessie";
import { RIJ_VELDEN } from "@/lib/vertaal/bronnen";
import { vacature } from "@/lib/data";
import { uuidOfNull } from "@/lib/formulier";
import { verwijderVacature } from "@/lib/acties/vacatures";
import { WEBSITE_URL } from "@/lib/website";

export const metadata: Metadata = { title: "Vacature" };

export default async function VacaturePagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nieuw?: string; taal?: string }> }) {
  const s = await vereisSessie();
  const { id } = await params;
  const { nieuw, taal: gekozen } = await searchParams;
  const taal = leesTaal(gekozen);
  const v = uuidOfNull(id) ? await vacature(id) : null;
  if (!v) notFound();

  const actief = v.zichtbaar && v.status === "actief";
  const vacatureLink = new URL(`/vacatures/${v.slug}`, WEBSITE_URL).href;
  const concept = v.linkedinConcept ?? [
    `Specified zoekt een ${v.titel}.`,
    v.locatie && `Locatie: ${v.locatie}`,
    "Interesse? Bekijk de vacature en solliciteer via onze website.",
  ].filter(Boolean).join("\n\n");

  return (
    <>
      <Paginakop titel={v.titel} terug={{ href: "/vacatures", label: "Alle vacatures" }} vul={40}>
        {v.slug && <LinkDelen websiteUrl={WEBSITE_URL} pad={`/vacatures/${encodeURIComponent(v.slug)}`} campagne={v.slug} />}
        <TaalTabs taal={taal} href={`/vacatures/${v.id}`} />
        <VerwijderKnop actie={verwijderVacature} id={v.id} wat={`de vacature ${v.titel}`} />
      </Paginakop>
      {taal === "en" ? (
        <EngelsPaneel tabel="vacatures" id={v.id} velden={RIJ_VELDEN.vacatures} en={v.en} model={zietTechniek(s) ? v.en?.model : undefined} />
      ) : (
        <>
          <VacatureFormulier vacature={v} websiteUrl={WEBSITE_URL} nieuwOpgeslagen={Boolean(nieuw)} />
          {(actief || v.linkedinConcept !== null) && (
            <LinkedInConcept id={v.id} tekst={concept} vacatureLink={vacatureLink} actief={actief} />
          )}
        </>
      )}
    </>
  );
}
