"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "../supabase/server";
import { isBeheerder, vereisSessie, zietTechniek } from "../sessie";
import { dbFout, tekst, uuidOfNull, type Resultaat } from "../formulier";
import { schoonDocument } from "../richtekst";
import { verversWebsite } from "../website";
import { RIJ_VELDEN, type Engels, type Tabel } from "../vertaal/bronnen";
import { engelsGewijzigd, isLeeg, vingerafdruk, type Veld, type Waarde } from "../vertaal/kern";
import { gebruiktModel, vertaalSleutel } from "../vertaal/gateway";
import { terugNaOpslaan, werkAchterstandWeg } from "../vertaal/uitvoeren";

/** Alles wat achterloopt in één keer in het Engels bijwerken (knop op het overzicht). */
export async function werkEngelsBij(): Promise<Resultaat> {
  const s = await vereisSessie();
  const sleutel = await vertaalSleutel();
  if (!sleutel) return { ok: false, melding: zietTechniek(s) ? "Vertalen kan hier niet: geen toegang tot de AI Gateway." : "Vertalen kan hier niet." };
  const { gelukt, mislukt, reden, over } = await werkAchterstandWeg(await supabaseServer(), isBeheerder(s), sleutel);
  revalidatePath("/");
  const { model, geweigerd } = gebruiktModel();
  // Model en foutcodes alleen voor SteylVisuals.
  const techniek = zietTechniek(s)
    ? [model && `Model: ${model}.`, geweigerd && `Niet beschikbaar: ${geweigerd}.`, reden].filter(Boolean).map((t) => ` ${t}`).join("")
    : "";
  if (mislukt) return { ok: false, melding: `${gelukt} bijgewerkt, ${mislukt} niet gelukt. Probeer het straks opnieuw.${techniek}` };
  return { ok: true, melding: (over ? `${gelukt} bijgewerkt, nog ${over} te gaan. Klik nog eens.` : "Het Engels is bij.") + techniek };
}

/** Met de hand verbeterd Engels van een vacature, artikel of teamlid. */
export async function slaEngelsOp(_: Resultaat, fd: FormData): Promise<Resultaat> {
  await vereisSessie();
  const tabel = tekst(fd, "__tabel", 20) as Tabel;
  const id = uuidOfNull(tekst(fd, "__id", 40));
  if (!Object.hasOwn(RIJ_VELDEN, tabel) || !id) return { ok: false, melding: "Onbekende tekst." };

  const sb = await supabaseServer();
  const { data: rij } = await sb.from(tabel).select("*").eq("id", id).maybeSingle();
  if (!rij) return { ok: false, melding: "Niet gevonden." };
  const en = (rij.en ?? {}) as Engels;
  const velden: Record<string, Waarde> = { ...en.velden };
  const bron: Record<string, string> = { ...en.bron };

  for (const v of RIJ_VELDEN[tabel]) {
    const naam = `en.${v.id}`;
    const w: Waarde =
      v.soort === "doc"
        ? schoonDocument(fd.get(naam))
        : v.soort === "lijst"
          ? tekst(fd, naam, 8000)
              .split("\n")
              .map((r) => r.trim().slice(0, v.max))
              .filter(Boolean)
              .slice(0, 20)
          : tekst(fd, naam, v.max);
    if (isLeeg(w)) {
      // Leeg gemaakt: dan mag het automatisch vertalen dit veld opnieuw invullen.
      delete velden[v.id];
      delete bron[v.id];
    } else {
      velden[v.id] = w;
      bron[v.id] = vingerafdruk((rij as Record<string, unknown>)[v.id]);
    }
  }

  const { data, error } = await sb.from(tabel).update({ en: { velden, bron, model: en.model } }).eq("id", id).select("id").single();
  if (error || !data) return { ok: false, melding: dbFout(error) };

  const slug = (rij as { slug?: string }).slug;
  await verversWebsite(tabel === "team" ? ["/en"] : tabel === "blog" ? ["/en/blog", `/en/blog/${slug}`] : ["/en", "/en/jobs", `/en/jobs/${slug}`]);
  let nederlands = "";
  if (fd.get("__terug") === "on") {
    const alsVelden = (w: Record<string, Waarde>): Veld[] =>
      RIJ_VELDEN[tabel].map((d) => ({ id: d.id, soort: d.soort === "tekstvak" ? "tekst" : d.soort, nl: w[d.id], max: d.max }));
    nederlands = await terugNaOpslaan(sb, { tabel, id, velden: engelsGewijzigd(alsVelden(en.velden ?? {}), alsVelden(velden)) });
  }
  revalidatePath(`/${tabel}/${id}`);
  return { ok: true, melding: `Engels opgeslagen${nederlands}`, opgeslagen: new Date().toISOString() };
}
