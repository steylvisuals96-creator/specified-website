import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Paginakop from "@/components/Paginakop";
import TeamFormulier from "@/components/TeamFormulier";
import VerwijderKnop from "@/components/VerwijderKnop";
import EngelsPaneel from "@/components/EngelsPaneel";
import TaalTabs from "@/components/TaalTabs";
import { leesTaal } from "@/lib/taal";
import { vereisSessie, zietTechniek } from "@/lib/sessie";
import { RIJ_VELDEN } from "@/lib/vertaal/bronnen";
import { media, teamlid } from "@/lib/data";
import { uuidOfNull } from "@/lib/formulier";
import { verwijderTeamlid } from "@/lib/acties/team";
import { BEHEER_URL, WEBSITE_URL } from "@/lib/website";

export const metadata: Metadata = { title: "Teamlid" };

export default async function TeamlidPagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nieuw?: string; taal?: string }> }) {
  const s = await vereisSessie();
  const { id } = await params;
  const { nieuw, taal: gekozen } = await searchParams;
  const taal = leesTaal(gekozen);
  const [lid, beelden] = await Promise.all([uuidOfNull(id) ? teamlid(id) : null, media()]);
  if (!lid) notFound();
  return (
    <>
      <Paginakop titel={`${lid.voornaam} ${lid.achternaam}`.trim()} terug={{ href: "/team", label: "Heel het team" }} vul={35}>
        <TaalTabs taal={taal} href={`/team/${lid.id}`} />
        <VerwijderKnop actie={verwijderTeamlid} id={lid.id} wat={`${lid.voornaam} uit het team`} />
      </Paginakop>
      {taal === "en" ? (
        <EngelsPaneel tabel="team" id={lid.id} velden={RIJ_VELDEN.team} en={lid.en} model={zietTechniek(s) ? lid.en?.model : undefined} />
      ) : (
        <TeamFormulier lid={lid} media={beelden} websiteUrl={WEBSITE_URL} beheerUrl={BEHEER_URL} nieuwOpgeslagen={Boolean(nieuw)} />
      )}
    </>
  );
}
