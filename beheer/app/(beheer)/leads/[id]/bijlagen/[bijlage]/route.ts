import { huidigeSessie, isBeheerder } from "@/lib/sessie";
import { supabaseServer } from "@/lib/supabase/server";
import { uuidOfNull } from "@/lib/formulier";
import { bijlageSleutel } from "@/lib/lead-dossier";
import { ondertekendeLink, r2Ingesteld } from "@/lib/r2";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; bijlage: string }> }) {
  const headers = { "Cache-Control": "private, no-store" };
  const sessie = await huidigeSessie();
  if (!sessie || !sessie.tweestapAan || !isBeheerder(sessie)) return new Response(null, { status: 403, headers });
  const { id, bijlage } = await params;
  if (!uuidOfNull(id) || !uuidOfNull(bijlage)) return new Response(null, { status: 404, headers });
  if (!r2Ingesteld()) return new Response(null, { status: 503, headers });
  const sb = await supabaseServer();
  const { data, error } = await sb.from("lead_bijlagen").select("id, lead_id, naam").eq("lead_id", id).eq("id", bijlage).maybeSingle();
  if (error) return new Response(null, { status: 503, headers });
  if (!data) return new Response(null, { status: 404, headers });
  const link = await ondertekendeLink(bijlageSleutel(data.lead_id, data.id), 60, data.naam);
  return new Response(null, { status: 302, headers: { ...headers, Location: link, "Referrer-Policy": "no-referrer" } });
}
