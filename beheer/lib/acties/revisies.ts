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

/**
 * Opmerking die op de website zelf is aangeklikt (/revisies/website). Blijft op
 * de pagina: de speld verschijnt meteen en je kunt de volgende plaatsen.
 */
export async function plaatsRevisie(_: Resultaat, fd: FormData): Promise<Resultaat> {
  await vereisSessie();
  const beschrijving = String(fd.get("beschrijving") ?? "").replace(/\r\n/g, "\n").trim();
  const pagina = revisiePad(String(fd.get("pagina") ?? ""));
  const prioriteit = String(fd.get("prioriteit") ?? "");
  const punt = revisiePunt(fd);
  const velden: Record<string, string> = {};
  if (!beschrijving || beschrijving.length > 6000) velden.beschrijving = "Schrijf je opmerking in maximaal 6.000 tekens.";
  if (!isKeuze(PRIORITEIT, prioriteit)) velden.prioriteit = "Kies een prioriteit.";
  if (!pagina || !punt) return { ok: false, melding: "De aangeklikte plek is niet meer geldig. Klik opnieuw op de website." };
  if (Object.keys(velden).length) return { ok: false, velden, melding: "Kijk de aangeduide velden na." };
  const sb = await supabaseServer();
  const rij = { titel: titelUit(beschrijving), beschrijving, pagina, prioriteit, apparaat: apparaatVoor(punt.breedte), ...punt };
  const { data, error } = await sb.from("revisies").insert(rij).select("id").single();
  if (error || !data) return { ok: false, melding: dbFout(error) };
  revalidatePath("/revisies");
  revalidatePath("/revisies/website");
  return { ok: true, melding: "Opmerking geplaatst.", id: data.id, opgeslagen: new Date().toISOString() };
}
