"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "../supabase/server";
import { vereisSessie, vereisBeheerder } from "../sessie";
import { dbFout, uuidOfNull, type Resultaat } from "../formulier";
import { revisieInvoer, revisiePad, revisiePunt, titelUit, apparaatVoor, STATUS, PRIORITEIT, isKeuze } from "../revisies";

export async function maakRevisie(_: Resultaat, fd: FormData): Promise<Resultaat> {
  await vereisSessie();
  const { rij, velden } = revisieInvoer(fd);
  if (Object.keys(velden).length) return { ok: false, velden, melding: "Kijk de aangeduide velden na." };
  const sb = await supabaseServer();
  const { data, error } = await sb.from("revisies").insert(rij).select("id").single();
  if (error || !data) return { ok: false, melding: dbFout(error) };
  revalidatePath("/revisies");
  redirect(`/revisies/${data.id}`);
}

export async function volgRevisieOp(_: Resultaat, fd: FormData): Promise<Resultaat> {
  await vereisBeheerder();
  const id = uuidOfNull(String(fd.get("id") ?? ""));
  const status = String(fd.get("status") ?? "");
  const prioriteit = String(fd.get("prioriteit") ?? "");
  const gewijzigd = String(fd.get("gewijzigd") ?? "");
  if (!id || !isKeuze(STATUS, status) || !isKeuze(PRIORITEIT, prioriteit) || !gewijzigd || Number.isNaN(Date.parse(gewijzigd))) return { ok: false, melding: "Laad de revisie opnieuw en probeer het nog eens." };
  const sb = await supabaseServer();
  const { data, error } = await sb.from("revisies").update({ status, prioriteit }).eq("id", id).eq("gewijzigd", gewijzigd).select("gewijzigd").maybeSingle();
  if (error) return { ok: false, melding: dbFout(error) };
  if (!data) return { ok: false, melding: "Iemand heeft deze revisie intussen gewijzigd. Vernieuw de pagina voordat je verdergaat." };
  revalidatePath("/revisies");
  revalidatePath(`/revisies/${id}`);
  return { ok: true, melding: "Opvolging opgeslagen.", opgeslagen: data.gewijzigd };
}

export async function reageerOpRevisie(_: Resultaat, fd: FormData): Promise<Resultaat> {
  await vereisSessie();
  const id = uuidOfNull(String(fd.get("id") ?? ""));
  const tekst = String(fd.get("tekst") ?? "").trim();
  if (!id || !tekst || tekst.length > 4000) return { ok: false, melding: "Vul een reactie van maximaal 4.000 tekens in." };
  const sb = await supabaseServer();
  const { error } = await sb.from("revisie_reacties").insert({ revisie_id: id, tekst });
  if (error) return { ok: false, melding: dbFout(error) };
  revalidatePath(`/revisies/${id}`);
  return { ok: true, melding: "Reactie toegevoegd.", opgeslagen: new Date().toISOString() };
}

/** Controleert één aangeklikte opmerking; geeft de rij voor de database of de fouten. */
function opmerkingUit(fd: FormData) {
  const beschrijving = String(fd.get("beschrijving") ?? "").replace(/\r\n/g, "\n").trim();
  const pagina = revisiePad(String(fd.get("pagina") ?? ""));
  const prioriteit = String(fd.get("prioriteit") ?? "");
  const punt = revisiePunt(fd);
  const velden: Record<string, string> = {};
  if (!beschrijving || beschrijving.length > 6000) velden.beschrijving = "Schrijf je opmerking in maximaal 6.000 tekens.";
  if (!isKeuze(PRIORITEIT, prioriteit)) velden.prioriteit = "Kies een prioriteit.";
  if (!pagina || !punt) return { melding: "De aangeklikte plek is niet meer geldig. Klik opnieuw op de website.", velden };
  if (Object.keys(velden).length) return { melding: "Kijk de aangeduide velden na.", velden };
  return { rij: { titel: titelUit(beschrijving), beschrijving, pagina, prioriteit, apparaat: apparaatVoor(punt.breedte), ...punt } };
}

/**
 * Opmerking die op de website zelf is aangeklikt (/revisies/website, in het frame).
 * Blijft op de pagina: de speld verschijnt meteen en je kunt de volgende plaatsen.
 */
export async function plaatsRevisie(_: Resultaat, fd: FormData): Promise<Resultaat> {
  await vereisSessie();
  const uit = opmerkingUit(fd);
  if (!uit.rij) return { ok: false, velden: uit.velden, melding: uit.melding };
  const sb = await supabaseServer();
  const { data, error } = await sb.from("revisies").insert(uit.rij).select("id").single();
  if (error || !data) return { ok: false, melding: dbFout(error) };
  revalidatePath("/revisies");
  revalidatePath("/revisies/website");
  return { ok: true, melding: "Opmerking geplaatst.", id: data.id, opgeslagen: new Date().toISOString() };
}

/**
 * Opmerkingen uit het revisietabblad (de website op ware grootte), in één keer
 * opgeslagen met de balk onderaan. Komen via postMessage van de website: alles
 * opnieuw controleren. Ongeldige worden overgeslagen en gemeld.
 */
export async function plaatsRevisies(invoer: unknown): Promise<{ opgeslagen: string[]; fout: string | null }> {
  await vereisSessie();
  if (!Array.isArray(invoer) || !invoer.length) return { opgeslagen: [], fout: "Er was niets om op te slaan." };
  if (invoer.length > 50) return { opgeslagen: [], fout: "Sla maximaal 50 opmerkingen tegelijk op." };
  const goed: { sleutel: string; rij: NonNullable<ReturnType<typeof opmerkingUit>["rij"]> }[] = [];
  let ongeldig = 0;
  for (const item of invoer) {
    const o = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const sleutel = typeof o.sleutel === "string" && /^[\w-]{1,64}$/.test(o.sleutel) ? o.sleutel : null;
    const fd = new FormData();
    for (const k of ["pagina", "beschrijving", "prioriteit", "breedte", "punt_x", "punt_y", "anker", "anker_x", "anker_y", "doel_tekst"]) {
      const v = o[k];
      if (typeof v === "string" || typeof v === "number") fd.set(k, String(v).slice(0, 6000));
    }
    const uit = opmerkingUit(fd);
    if (sleutel && uit.rij) goed.push({ sleutel, rij: uit.rij });
    else ongeldig++;
  }
  const melding = ongeldig ? `${ongeldig} ${ongeldig === 1 ? "opmerking was" : "opmerkingen waren"} ongeldig en ${ongeldig === 1 ? "is" : "zijn"} niet opgeslagen.` : null;
  if (!goed.length) return { opgeslagen: [], fout: melding };
  const sb = await supabaseServer();
  const { error } = await sb.from("revisies").insert(goed.map((g) => g.rij));
  if (error) return { opgeslagen: [], fout: dbFout(error) };
  revalidatePath("/revisies");
  revalidatePath("/revisies/website");
  return { opgeslagen: goed.map((g) => g.sleutel), fout: melding };
}
