"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Nav from "@/components/Nav";
import HeroTekening from "@/components/HeroTekening";
import Disciplines from "@/components/Disciplines";
import Split from "@/components/Split";
import Jobs from "@/components/Jobs";
import Team from "@/components/Team";
import CTA from "@/components/CTA";
import Footer from "@/components/Footer";
import { getTeam, veiligeLink, type TeamMember } from "@/lib/settings";
import ScrollMomenten from "@/components/ScrollMomenten";
import BewerkOverlay from "@/components/BewerkOverlay";
import VoorbeeldFocus from "@/components/VoorbeeldFocus";
import { samenvoegen, STANDAARD_TAAL } from "@/lib/website";
import { useTaal } from "@/components/TaalContext";
import { useVoorbeeld } from "@/lib/useVoorbeeld";

/**
 * Live voorbeeld van de homepage naast het formulier in het beheer. Klik je
 * daar in een veld, dan scrollt deze pagina naar dat stuk (VoorbeeldFocus).
 * Tekst verschijnt direct; de tekening in de hero wordt pas opnieuw opgebouwd
 * zodra je even stopt met typen (ze bouwt zich bij elke wijziging helemaal op).
 */
export default function HomeVoorbeeld() {
  const { data, focus } = useVoorbeeld();
  // De echte teamleden (met hun id), zodat een klik op een lid de editor van dat lid opent.
  const [team, setTeam] = useState<TeamMember[]>([]);
  // Op /en/voorbeeld/home: de Engelse teksten (schakelaar EN in het beheer).
  const taal = useTaal();
  useEffect(() => {
    getTeam(taal).then(setTeam);
  }, [taal]);
  const inhoud = useMemo(() => (data ? samenvoegen(data, taal) : STANDAARD_TAAL[taal]), [data, taal]);

  const heroDeel = useMemo(
    () => ({ hero: inhoud.hero, tekening: inhoud.tekening, callouts: inhoud.callouts }),
    [inhoud],
  );
  const sleutel = JSON.stringify(heroDeel);
  const [hero, setHero] = useState({ sleutel, deel: heroDeel });
  // Het uitstel hangt aan de inhoud (sleutel), niet aan elk nieuw bericht: een
  // identiek bericht mag de timer niet telkens opnieuw starten.
  const heroRef = useRef(heroDeel);
  heroRef.current = heroDeel;
  useEffect(() => {
    const t = setTimeout(() => setHero({ sleutel, deel: heroRef.current }), 700);
    return () => clearTimeout(t);
  }, [sleutel]);

  return (
    <>
      <BewerkOverlay />
      <VoorbeeldFocus focus={focus} />
      <Nav />
      <main>
        <HeroTekening key={hero.sleutel} inhoud={hero.deel} />
        <Disciplines inhoud={inhoud.consultants} />
        <Split kolommen={inhoud.diensten} taal={taal} />
        <Jobs jobs={[]} titel={inhoud.jobs.titel} linkTekst={inhoud.jobs.linkTekst} leeg={inhoud.jobs.leeg} openKnop={inhoud.jobs.openKnop} taal={taal} />
        <Team members={team} titel={inhoud.team.titel} titelAccent={inhoud.team.accent} taal={taal} />
        <CTA titel={inhoud.cta.titel} email={inhoud.contact.email || undefined} telefoon={inhoud.contact.telefoon || undefined} />
      </main>
      <ScrollMomenten />
      <Footer linkedin={veiligeLink(inhoud.contact.linkedin)} footerTekst={inhoud.contact.footerTekst || undefined} />
    </>
  );
}
