"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { uuidOfNull, tekst } from "../formulier";
import { vereisBeheerder, zietTechniek } from "../sessie";
import { adminIngesteld, supabaseAdmin } from "../supabase/server";
import { verversWebsite } from "../website";
import { seoConfig } from "../seo/config";
import { zoekSignalen } from "../seo/onderzoek";
import { leesPagina, voerSeoUit } from "../seo/uitvoeren";

export async function beslisSeo(fd: FormData) {
  const sessie = await vereisBeheerder();
  const id = uuidOfNull(tekst(fd, "id", 40));
  const keuze = tekst(fd, "keuze", 20);
  if (!id || !["toepassen", "verwerpen"].includes(keuze) || !adminIngesteld()) redirect("/seo?melding=fout");

  const toepassen = keuze === "toepassen";
  const { data: pad, error } = await supabaseAdmin({ timeout: 9000 }).rpc("seo_beslis", {
    p_id: id, p_toepassen: toepassen, p_beheerder: sessie.id,
  });
  if (error) redirect("/seo?melding=fout");
  if (pad && toepassen) await verversWebsite([pad]);
  revalidatePath("/seo");
  redirect(`/seo?melding=${pad ? keuze : "ingehaald"}`);
}

export async function controleerSeo() {
  if (!zietTechniek(await vereisBeheerder())) redirect("/seo");

  const { site, google } = seoConfig();
  const [website, zoekdata] = await Promise.all([
    site
      ? leesPagina(site).then((pagina) => pagina
        ? "De homepage is bereikbaar en bevat een SEO-titel en beschrijving."
        : "De homepage geeft geen leesbare SEO-titel en beschrijving of staat op noindex."
      ).catch(() => "De homepage kon niet worden opgehaald. Controleer het canonieke adres.")
      : Promise.resolve("Stel SEO_SITE_URL in om de homepage te kunnen controleren."),
    site && google
      ? zoekSignalen(site, google, new Date()).then(({ signalen }) => signalen.length
        ? `Google geeft toegang. ${signalen.length} van de opgevolgde pagina’s voldoen aan de drempels voor een metadatavoorstel.`
        : "Google geeft toegang. Binnen de gemeten periode voldoet geen opgevolgde pagina aan de drempels voor een metadatavoorstel."
      ).catch((fout: unknown) => fout instanceof Error ? fout.message : "Google Search Console kon niet worden gecontroleerd.")
      : Promise.resolve("Stel het publieke adres en de toegang tot Google Search Console in."),
  ]);

  return { website, zoekdata };
}

export async function startSeo(fd: FormData) {
  if (!zietTechniek(await vereisBeheerder())) redirect("/seo");
  if (fd.get("bevestig") !== "ja") redirect("/seo?melding=run-bevestig");

  const { status } = await voerSeoUit("beheer");
  const uitslag = {
    klaar: "run-klaar",
    mislukt: "run-mislukt",
    uit: "run-uit",
    "configuratie ontbreekt": "run-config",
    "deze week al gestart": "run-dubbel",
  };
  revalidatePath("/seo");
  redirect(`/seo?melding=${uitslag[status]}`);
}
