"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "../supabase/server";
import { vereisBeheerder } from "../sessie";
import { dbFout, datum, tekst, uuidOfNull, type Resultaat } from "../formulier";
import { isFase, isHerkomstHandmatig, isSoort } from "../leads";
import { r2Ingesteld, verwijderBestand } from "../r2";

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const ververs = (id?: string) => {
  revalidatePath("/leads");
  if (id) revalidatePath(`/leads/${id}`);
};

/** Contactgegevens uit een formulier (nieuw of wijzigen). */
function gegevens(fd: FormData) {
  const velden: Record<string, string> = {};
  const naam = tekst(fd, "naam", 160);
  const email = tekst(fd, "email", 200) || null;
  if (!naam) velden.naam = "Vul een naam in.";
  if (email && !EMAIL.test(email)) velden.email = "Dat e-mailadres klopt niet.";
  const herkomst = tekst(fd, "herkomst_handmatig", 20);
  return {
    velden,
    rij: {
      naam,
      email,
      telefoon: tekst(fd, "telefoon", 60) || null,
      bedrijf: tekst(fd, "bedrijf", 200) || null,
      vacature: tekst(fd, "vacature", 200) || null,
      bericht: tekst(fd, "bericht", 6000) || null,
      herkomst_handmatig: isHerkomstHandmatig(herkomst) ? herkomst : null,
    },
  };
}

/** Opvolging: eigenaar en wanneer/wat. */
function opvolging(fd: FormData) {
  const eigenaar = uuidOfNull(tekst(fd, "eigenaar", 40));
  const opvolgen_op = datum(fd, "opvolgen_op");
  const opvolg_actie = tekst(fd, "opvolg_actie", 200) || null;
  return { eigenaar, opvolgen_op, opvolg_actie };
}

export async function maakLead(_: Resultaat, fd: FormData): Promise<Resultaat> {
  await vereisBeheerder();
  const soort = tekst(fd, "soort", 20);
  if (!isSoort(soort)) return { ok: false, melding: "Kies bedrijf of kandidaat." };
  const { velden, rij } = gegevens(fd);
  if (Object.keys(velden).length) return { ok: false, velden, melding: "Kijk de aangeduide velden na." };
  const sb = await supabaseServer();
  const { data, error } = await sb.from("leads").insert({ soort, bron: "handmatig", ...rij, ...opvolging(fd) }).select("id").single();
  if (error || !data) return { ok: false, melding: dbFout(error) };
  ververs();
  redirect(`/leads/${data.id}`);
}

export async function wijzigLead(_: Resultaat, fd: FormData): Promise<Resultaat> {
  await vereisBeheerder();
  const id = uuidOfNull(tekst(fd, "id", 40));
  if (!id) return { ok: false, melding: "Laad de lead opnieuw." };
  const { velden, rij } = gegevens(fd);
  if (Object.keys(velden).length) return { ok: false, velden, melding: "Kijk de aangeduide velden na." };
  const sb = await supabaseServer();
  const { data, error } = await sb.from("leads").update(rij).eq("id", id).select("gewijzigd").maybeSingle();
  if (error) return { ok: false, melding: dbFout(error) };
  if (!data) return { ok: false, melding: "Deze lead bestaat niet meer." };
  ververs(id);
  return { ok: true, melding: "Gegevens opgeslagen.", opgeslagen: data.gewijzigd };
}

/** Fase, eigenaar en opvolgdatum vanuit de detailpagina, met controle op gelijktijdig werk. */
export async function volgLeadOp(_: Resultaat, fd: FormData): Promise<Resultaat> {
  await vereisBeheerder();
  const id = uuidOfNull(tekst(fd, "id", 40));
  const soort = tekst(fd, "soort", 20);
  const fase = tekst(fd, "fase", 30);
  const gewijzigd = tekst(fd, "gewijzigd", 40);
  if (!id || !isSoort(soort) || !isFase(soort, fase) || Number.isNaN(Date.parse(gewijzigd))) return { ok: false, melding: "Laad de lead opnieuw en probeer het nog eens." };
  const sb = await supabaseServer();
  const { data, error } = await sb.from("leads").update({ fase, ...opvolging(fd) }).eq("id", id).eq("gewijzigd", gewijzigd).select("gewijzigd").maybeSingle();
  if (error) return { ok: false, melding: dbFout(error) };
  if (!data) return { ok: false, melding: "Iemand heeft deze lead intussen gewijzigd. Vernieuw de pagina voordat je verdergaat." };
  ververs(id);
  return { ok: true, melding: "Opvolging opgeslagen.", opgeslagen: data.gewijzigd };
}

/**
 * Verplaatsen op het bord (slepen of de keuzelijst op de kaart). Bewust zonder
 * versiecontrole: alleen de fase verandert, en de historiek legt elke stap vast.
 */
export async function verplaatsLead(id: string, soort: string, fase: string): Promise<{ ok: boolean; melding?: string }> {
  await vereisBeheerder();
  if (!uuidOfNull(id) || !isSoort(soort) || !isFase(soort, fase)) return { ok: false, melding: "Ongeldige fase." };
  const sb = await supabaseServer();
  const { data, error } = await sb.from("leads").update({ fase }).eq("id", id).eq("soort", soort).select("id").maybeSingle();
  if (error || !data) return { ok: false, melding: error ? dbFout(error) : "Deze lead bestaat niet meer." };
  ververs(id);
  return { ok: true };
}

export async function noteerBijLead(_: Resultaat, fd: FormData): Promise<Resultaat> {
  await vereisBeheerder();
  const id = uuidOfNull(tekst(fd, "id", 40));
  const notitie = tekst(fd, "tekst", 4000);
  if (!id || !notitie) return { ok: false, melding: "Schrijf een notitie van maximaal 4.000 tekens." };
  const sb = await supabaseServer();
  const { error } = await sb.from("lead_notities").insert({ lead_id: id, tekst: notitie });
  if (error) return { ok: false, melding: dbFout(error) };
  ververs(id);
  return { ok: true, melding: "Notitie toegevoegd.", opgeslagen: new Date().toISOString() };
}

/**
 * Verwijdert de lead met notities en historiek, en het cv in R2. Ook de anonieme
 * gebeurtenissen in de statistieken gaan mee: wie een lead wist, bedoelt meestal dat
 * hij niet had mogen bestaan (test, dubbel). De bewaarcron laat ze wel staan.
 */
export async function verwijderLead(fd: FormData) {
  await vereisBeheerder();
  const id = uuidOfNull(tekst(fd, "id", 40));
  if (!id) redirect("/leads");
  const sb = await supabaseServer();
  const { data } = await sb.from("leads").select("soort, cv_sleutel").eq("id", id).maybeSingle();
  if (!data) redirect("/leads");
  if (data.cv_sleutel) {
    // Geen lead zonder cv-opruiming: lukt R2 niet, dan blijft alles staan.
    if (!r2Ingesteld()) redirect(`/leads/${id}?fout=cv`);
    try {
      await verwijderBestand(data.cv_sleutel, AbortSignal.timeout(10_000));
    } catch {
      redirect(`/leads/${id}?fout=cv`);
    }
  }
  const { error: foutGebeurtenissen } = await sb.from("lead_gebeurtenissen").delete().eq("lead_id", id);
  if (foutGebeurtenissen) redirect(`/leads/${id}?fout=verwijderen`);
  const { error } = await sb.from("leads").delete().eq("id", id);
  if (error) redirect(`/leads/${id}?fout=verwijderen`);
  ververs();
  redirect(`/leads?soort=${data.soort}&verwijderd=1`);
}

/**
 * Trekt de toestemming voor nieuws en vacatures in (bv. op vraag van de persoon).
 * Opnieuw aanzetten kan alleen de persoon zelf, via een formulier op de website.
 */
export async function trekToestemmingIn(fd: FormData) {
  await vereisBeheerder();
  const id = uuidOfNull(tekst(fd, "id", 40));
  if (!id) redirect("/leads");
  const sb = await supabaseServer();
  const { error } = await sb.from("leads").update({ marketing_toestemming: false }).eq("id", id);
  if (error) redirect(`/leads/${id}?fout=toestemming`);
  ververs(id);
  redirect(`/leads/${id}`);
}
