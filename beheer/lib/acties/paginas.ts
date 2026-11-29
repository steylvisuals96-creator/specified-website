"use server";

import { revalidatePath } from "next/cache";
import { supabaseServer } from "../supabase/server";
import { vereisBeheerder } from "../sessie";
import { controleerPagina, uitFormulierPagina } from "../paginas";
import { paginaSchema } from "../paginas-server";
import { dbFout, tekst, type Resultaat } from "../formulier";
import { verversWebsite } from "../website";
import { terugNaOpslaan, vertaalNaOpslaan } from "../vertaal/uitvoeren";
import { paginaVelden } from "../vertaal/bronnen";
import { engelsGewijzigd } from "../vertaal/kern";
import { leesTaal, metTaal, rijSleutel } from "../taal";

export async function slaPaginaOp(_: Resultaat, fd: FormData): Promise<Resultaat> {
  await vereisBeheerder();
  const sleutel = tekst(fd, "__pagina", 40);
  const taal = leesTaal(fd.get("__taal"));
  const schema = await paginaSchema(taal);
  const def = schema.find((p) => p.sleutel === sleutel);
  if (!def) return { ok: false, melding: "Onbekende pagina, of de website is even niet bereikbaar. Probeer het opnieuw." };

  const waarde = uitFormulierPagina(def, fd);
  const velden = controleerPagina(def, waarde);
  if (Object.keys(velden).length) return { ok: false, velden, melding: "Een paar velden kloppen nog niet." };

  const sb = await supabaseServer();
  const terug = taal === "en" && fd.get("__terug") === "on";
  const vorig = terug ? (await sb.from("pagina_inhoud").select("waarde").eq("sleutel", rijSleutel(sleutel, taal)).maybeSingle()).data?.waarde : undefined;
  const { data, error } = await sb.from("pagina_inhoud").update({ waarde }).eq("sleutel", rijSleutel(sleutel, taal)).select("sleutel").single();
  if (error || !data) return { ok: false, melding: dbFout(error) };

  // Menu, footer, formulieren en vaste labels ("ui.…") staan op veel pagina's: dan alles verversen.
  const overal = def.groepen.some((g) => g.velden.some((v) => v.sleutel.startsWith("ui.")));
  // Gedeelde lijsten staan op meerdere pagina's: die allemaal verversen.
  const paden = overal ? ["layout"] : sleutel === "algemeen" ? schema.map((p) => p.pad).filter((p): p is string => Boolean(p)) : def.pad ? [def.pad] : [];
  await verversWebsite(paden);
  let engels = taal === "nl" ? await vertaalNaOpslaan(sb, { pagina: sleutel }) : "";
  if (terug) {
    // `def` is het Engelse schema, dus met de Engelse standaardteksten.
    const velden = (w: unknown) => paginaVelden(def, (w ?? {}) as Record<string, unknown>, {});
    engels = await terugNaOpslaan(sb, { pagina: sleutel, velden: engelsGewijzigd(velden(vorig), velden(waarde)) });
  }
  revalidatePath(`/paginas/${sleutel}`);
  revalidatePath(metTaal("/paginas", taal));
  return { ok: true, melding: `Staat online${engels}`, opgeslagen: new Date().toISOString() };
}
