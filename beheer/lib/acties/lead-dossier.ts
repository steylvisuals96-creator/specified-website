"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { vereisBeheerder } from "../sessie";
import { supabaseServer } from "../supabase/server";
import { dbFout, tekst, uuidOfNull, type Resultaat } from "../formulier";
import { dossierDatum, KANALEN } from "../lead-dossier";

export async function noteerContactmoment(_: Resultaat, fd: FormData): Promise<Resultaat> {
  const sessie = await vereisBeheerder();
  if (!sessie.tweestapAan) return { ok: false, melding: "Log in met tweestapsverificatie." };
  const id = uuidOfNull(tekst(fd, "lead", 40));
  const kanaal = tekst(fd, "kanaal", 20);
  const op = tekst(fd, "op", 20);
  const bericht = tekst(fd, "tekst", 8000);
  const schriftelijk = kanaal === "mail" || kanaal === "whatsapp";
  const richting = schriftelijk ? tekst(fd, "richting", 20) : "gesprek";
  if (!id || !Object.hasOwn(KANALEN, kanaal) || !dossierDatum(op) || !bericht) {
    return { ok: false, melding: "Kies een kanaal, vul een geldige datum in en voeg het bericht of de samenvatting toe." };
  }
  if (schriftelijk && richting !== "ontvangen" && richting !== "verzonden") return { ok: false, melding: "Kies ontvangen of verzonden." };

  const sb = await supabaseServer();
  const { error } = await sb.from("lead_contactmomenten").insert({
    lead_id: id, kanaal, richting, op, tekst: bericht, onderwerp: tekst(fd, "onderwerp", 200) || null,
  });
  if (error) return { ok: false, melding: dbFout(error) };
  revalidatePath(`/leads/${id}`);
  return { ok: true, melding: "Contactmoment toegevoegd." };
}

async function verwijderUitDossier(lead: string, tabel: "lead_bijlagen" | "lead_contactmomenten", fd: FormData) {
  const sessie = await vereisBeheerder();
  const id = uuidOfNull(tekst(fd, "id", 40));
  if (!uuidOfNull(lead) || !id) redirect("/leads");
  if (!sessie.tweestapAan) redirect(`/leads/${lead}?fout=dossier`);
  const sb = await supabaseServer();
  const { data, error } = await sb.from(tabel).delete().eq("id", id).eq("lead_id", lead).select("id").maybeSingle();
  if (error || !data) redirect(`/leads/${lead}?fout=dossier`);
  revalidatePath(`/leads/${lead}`);
  redirect(`/leads/${lead}#${tabel === "lead_bijlagen" ? "bijlagen" : "contactverkeer"}`);
}

export async function verwijderLeadBijlage(lead: string, fd: FormData) {
  return verwijderUitDossier(lead, "lead_bijlagen", fd);
}

export async function verwijderContactmoment(lead: string, fd: FormData) {
  return verwijderUitDossier(lead, "lead_contactmomenten", fd);
}

export async function stelWhatsAppIn(lead: string, aan: boolean, _fd: FormData) {
  const sessie = await vereisBeheerder();
  if (!uuidOfNull(lead)) redirect("/leads");
  if (!sessie.tweestapAan) redirect(`/leads/${lead}?fout=whatsapp`);
  const sb = await supabaseServer();
  const { data, error } = await sb.from("leads").update({ whatsapp_toestaan: aan }).eq("id", lead).select("id").maybeSingle();
  if (error || !data) redirect(`/leads/${lead}?fout=whatsapp`);
  revalidatePath(`/leads/${lead}`);
  redirect(`/leads/${lead}#contactverkeer`);
}
