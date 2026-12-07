import { timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/server";
import { r2Ingesteld, verwijderBestand } from "@/lib/r2";
import { BEWAAR_KANDIDATEN_MAANDEN } from "@/lib/leads";

/**
 * Bewaartermijn: verwijdert elke nacht kandidaten (en hun cv in R2) zonder
 * activiteit sinds BEWAAR_KANDIDATEN_MAANDEN. Notities en historiek gaan mee
 * (on delete cascade).
 */
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  const geheim = process.env.CRON_SECRET;
  const ontvangen = Buffer.from(req.headers.get("authorization") ?? "");
  const verwacht = Buffer.from(`Bearer ${geheim ?? ""}`);
  if (!geheim || ontvangen.length !== verwacht.length || !timingSafeEqual(ontvangen, verwacht)) {
    return Response.json({ status: "niet toegestaan" }, { status: 401 });
  }

  const grens = new Date();
  grens.setMonth(grens.getMonth() - BEWAAR_KANDIDATEN_MAANDEN);
  const sb = supabaseAdmin({ timeout: 20_000 });
  const { data, error } = await sb.from("leads").select("id, cv_sleutel").eq("soort", "kandidaat").lt("gewijzigd", grens.toISOString()).limit(200);
  if (error) return Response.json({ status: "mislukt" }, { status: 500 });

  let verwijderd = 0;
  for (const lead of data ?? []) {
    // Eerst het cv: lukt dat niet, dan blijft de lead staan en probeert de volgende nacht het opnieuw.
    if (lead.cv_sleutel) {
      if (!r2Ingesteld()) continue;
      try {
        await verwijderBestand(lead.cv_sleutel, AbortSignal.timeout(10_000));
      } catch {
        continue;
      }
    }
    const { error: weg } = await sb.from("leads").delete().eq("id", lead.id);
    if (!weg) verwijderd++;
  }
  const tot = new Date();
  const onaf = new Date(tot.getTime() - 60 * 60 * 1000).toISOString();
  const { error: tijd } = await sb.from("lead_bijlagen").delete().eq("klaar", false).lt("aangemaakt", onaf);
  const { data: opruimen, error: lees } = await sb.from("lead_bijlagen_opruimen")
    .select("sleutel").lte("vanaf", tot.toISOString()).order("vanaf").limit(100);
  if (tijd || lees || (opruimen?.length && !r2Ingesteld())) {
    return Response.json({ status: "bijlagenopruiming mislukt", verwijderd }, { status: 500 });
  }

  let bijlagenVerwijderd = 0;
  let bijlagenMislukt = 0;
  // De wachtrij blijft bestaan na het verwijderen van een lead. Een fout is veilig opnieuw te proberen.
  if (opruimen?.length) {
    const signaal = AbortSignal.timeout(12_000);
    for (const bestand of opruimen) {
      if (signaal.aborted) break;
      try {
        await verwijderBestand(bestand.sleutel, signaal);
        const { error: weg } = await sb.from("lead_bijlagen_opruimen").delete().eq("sleutel", bestand.sleutel);
        if (weg) bijlagenMislukt++;
        else bijlagenVerwijderd++;
      } catch {
        bijlagenMislukt++;
      }
    }
  }
  return Response.json({ status: "klaar", verwijderd, bijlagenVerwijderd, bijlagenMislukt }, { headers: { "Cache-Control": "no-store" } });
}

export function HEAD() {
  return new Response(null, { status: 405, headers: { Allow: "GET" } });
}
