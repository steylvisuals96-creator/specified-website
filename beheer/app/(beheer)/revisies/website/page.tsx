import type { Metadata } from "next";
import RevisieWebsite, { type WebsiteRevisie } from "@/components/RevisieWebsite";
import { vereisSessie } from "@/lib/sessie";
import { supabaseServer } from "@/lib/supabase/server";
import { revisiePad } from "@/lib/revisies";
import { uuidOfNull } from "@/lib/formulier";
import { WEBSITE_URL } from "@/lib/website";

export const metadata: Metadata = { title: "Opmerkingen op de website" };

/** Cachebreker voor het frame: elke keer een vers voorbeeld. */
const nieuweVersie = () => Date.now().toString(36);

/**
 * De echte website in een frame: klik ergens en schrijf erbij wat er moet veranderen.
 * ?pad=/voor-bedrijven opent die pagina, ?r=<id> toont die opmerking.
 */
export default async function RevisiesOpWebsite({ searchParams }: { searchParams: Promise<{ pad?: string; r?: string }> }) {
  const sessie = await vereisSessie();
  const params = await searchParams;
  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("revisies")
    .select("id, titel, beschrijving, pagina, status, prioriteit, auteur_naam, aangemaakt, breedte, punt_x, punt_y, anker, anker_x, anker_y, doel_tekst")
    .not("punt_x", "is", null)
    .order("aangemaakt")
    .order("id")
    .limit(1000);
  const revisies = (data ?? []) as WebsiteRevisie[];
  const actief = uuidOfNull(params.r ?? "");
  const gekozen = actief ? revisies.find((r) => r.id === actief) : undefined;
  const pad = revisiePad(gekozen?.pagina ?? params.pad ?? "/") ?? "/";
  return (
    <RevisieWebsite
      websiteUrl={WEBSITE_URL}
      startPad={pad}
      startBreedte={gekozen?.breedte ?? null}
      startActief={gekozen?.id ?? null}
      revisies={revisies}
      laadFout={!!error}
      naam={sessie.naam}
      versie={nieuweVersie()}
    />
  );
}
