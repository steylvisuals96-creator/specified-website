import { randomUUID } from "node:crypto";
import { huidigeSessie, isBeheerder } from "@/lib/sessie";
import { supabaseAdmin, supabaseServer, adminIngesteld } from "@/lib/supabase/server";
import { uuidOfNull } from "@/lib/formulier";
import { leesBijlage } from "@/lib/bijlage-inhoud";
import { bijlageSleutel } from "@/lib/lead-dossier";
import { r2Ingesteld, zetBestand } from "@/lib/r2";

export const runtime = "nodejs";

const fout = (melding: string, status: number) => Response.json({ melding }, { status });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const sessie = await huidigeSessie();
  if (!sessie || !sessie.tweestapAan || !isBeheerder(sessie)) return fout("Geen toegang.", 403);
  if (req.headers.get("origin") !== new URL(req.url).origin) return fout("Geen toegang.", 403);
  const leadId = uuidOfNull((await params).id)?.toLowerCase();
  if (!leadId) return fout("Deze lead bestaat niet.", 404);
  if (!adminIngesteld() || !r2Ingesteld()) return fout("Bijlagenopslag is niet beschikbaar.", 503);

  const sb = await supabaseServer();
  const { data: lead, error } = await sb.from("leads").select("id").eq("id", leadId).maybeSingle();
  if (error) return fout("De lead kon niet geladen worden.", 503);
  if (!lead) return fout("Deze lead bestaat niet.", 404);

  const form = await req.formData().catch(() => null);
  const bestand = await leesBijlage(form?.get("bestand"));
  if (!bestand) return fout("Kies een ondersteund bestand van maximaal 4 MB.", 400);

  const id = randomUUID();
  const admin = supabaseAdmin({ timeout: 8000 });
  const tabel = admin.from("lead_bijlagen");
  const { error: ins } = await tabel.insert({
    id, lead_id: leadId, naam: bestand.naam, bytes: bestand.inhoud.byteLength, auteur_naam: sessie.naam.slice(0, 250) || "Teamlid",
  });
  if (ins) return fout("De bijlage kon niet geregistreerd worden.", 503);

  try {
    await zetBestand(bijlageSleutel(leadId, id), bestand.inhoud, "application/octet-stream", AbortSignal.timeout(12_000), { prive: true });
    const { data: klaar, error: opslag } = await tabel.update({ klaar: true }).eq("id", id).select("id").maybeSingle();
    if (opslag || !klaar) throw new Error("Registratie niet bevestigd");
    return Response.json({ ok: true }, { status: 201 });
  } catch {
    // De database plant de verwijdering in. Bij een onderbreking ruimt de cron onafgewerkte uploads op.
    await tabel.delete().eq("id", id).eq("klaar", false);
    return fout("Uploaden lukte niet. Vernieuw de fiche en probeer het opnieuw.", 503);
  }
}
