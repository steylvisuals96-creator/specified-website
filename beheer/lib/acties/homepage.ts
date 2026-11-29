"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "../supabase/server";
import { vereisBeheerder } from "../sessie";
import { controleer, uitFormulier } from "../homepage";
import { dbFout, type Resultaat } from "../formulier";
import { verversWebsite } from "../website";
import { homepageStandaard, terugNaOpslaan, vertaalNaOpslaan } from "../vertaal/uitvoeren";
import { homepageVelden } from "../vertaal/bronnen";
import { engelsGewijzigd } from "../vertaal/kern";
import { leesTaal, rijSleutel } from "../taal";

export async function slaHomepageOp(_: Resultaat, fd: FormData): Promise<Resultaat> {
  await vereisBeheerder();
  const taal = leesTaal(fd.get("__taal"));
  const waarde = uitFormulier(fd);
  // E-mail, telefoon en LinkedIn staan alleen in de Nederlandse rij (gedeeld door beide talen).
  if (taal !== "nl" && waarde.contact && typeof waarde.contact === "object") {
    const { footerTekst } = waarde.contact as { footerTekst?: string };
    waarde.contact = footerTekst ? { footerTekst } : undefined;
    if (!waarde.contact) delete waarde.contact;
  }
  const velden = controleer(waarde);
  if (Object.keys(velden).length) return { ok: false, velden, melding: "Een paar velden kloppen nog niet." };

  const sb = await supabaseServer();
  const terug = taal === "en" && fd.get("__terug") === "on";
  const vorig = terug ? (await sb.from("pagina_inhoud").select("waarde").eq("sleutel", rijSleutel("homepage", taal)).maybeSingle()).data?.waarde : undefined;
  const { data, error } = await sb
    .from("pagina_inhoud")
    .update({ waarde })
    .eq("sleutel", rijSleutel("homepage", taal))
    .select("sleutel")
    .single();
  if (error || !data) return { ok: false, melding: dbFout(error) };

  // Contact en footer staan op elke pagina.
  await verversWebsite([taal === "nl" ? "/" : `/${taal}`, "layout"]);
  let engels = taal === "nl" ? await vertaalNaOpslaan(sb, { pagina: "homepage" }) : "";
  if (terug) {
    const standaard = await homepageStandaard();
    if (standaard) {
      const velden = (w: unknown) => homepageVelden((w ?? {}) as Record<string, unknown>, {}, standaard.en);
      engels = await terugNaOpslaan(sb, { pagina: "homepage", velden: engelsGewijzigd(velden(vorig), velden(waarde)) });
    }
  }
  revalidatePath("/homepage");
  // Sinds de overstap (2026-11-15) leest de website uit Supabase: opslaan is meteen online.
  return { ok: true, melding: `Staat online${engels}`, opgeslagen: new Date().toISOString() };
}
