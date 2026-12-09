import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Paginakop from "@/components/Paginakop";
import LinkDelen from "@/components/LinkDelen";
import ArtikelFormulier from "@/components/ArtikelFormulier";
import VerwijderKnop from "@/components/VerwijderKnop";
import EngelsPaneel from "@/components/EngelsPaneel";
import TaalTabs from "@/components/TaalTabs";
import { leesTaal } from "@/lib/taal";
import { vereisSessie, zietTechniek } from "@/lib/sessie";
import { RIJ_VELDEN } from "@/lib/vertaal/bronnen";
import { artikel, media, team } from "@/lib/data";
import { uuidOfNull } from "@/lib/formulier";
import { verwijderArtikel } from "@/lib/acties/blog";
import { BEHEER_URL, WEBSITE_URL } from "@/lib/website";

export const metadata: Metadata = { title: "Artikel" };

export default async function ArtikelPagina({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nieuw?: string; taal?: string }> }) {
  const s = await vereisSessie();
  const { id } = await params;
  const { nieuw, taal: gekozen } = await searchParams;
  const taal = leesTaal(gekozen);
  const [a, leden, beelden] = await Promise.all([uuidOfNull(id) ? artikel(id) : null, team(), media()]);
  if (!a) notFound();

  return (
    <>
      <Paginakop titel={a.titel} terug={{ href: "/blog", label: "Alle artikels" }} vul={45}>
        {a.slug && <LinkDelen websiteUrl={WEBSITE_URL} pad={`/blog/${encodeURIComponent(a.slug)}`} campagne={a.slug} />}
        <TaalTabs taal={taal} href={`/blog/${a.id}`} />
        <VerwijderKnop actie={verwijderArtikel} id={a.id} wat={`het artikel ${a.titel}`} />
      </Paginakop>
      {taal === "en" ? (
        <EngelsPaneel tabel="blog" id={a.id} velden={RIJ_VELDEN.blog} en={a.en} model={zietTechniek(s) ? a.en?.model : undefined} />
      ) : (
        <ArtikelFormulier artikel={a} team={leden} media={beelden} websiteUrl={WEBSITE_URL} beheerUrl={BEHEER_URL} nieuwOpgeslagen={Boolean(nieuw)} />
      )}
    </>
  );
}
